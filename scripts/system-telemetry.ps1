param(
  [Parameter(Mandatory = $true)][string]$OutFile,
  [int]$ParentPid = 0,
  [int]$IntervalMs = 1000,
  [int]$HistoryLength = 24
)

$ErrorActionPreference = 'Stop'

$nativeSource = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class HudPdh {
  [DllImport("pdh.dll", CharSet=CharSet.Unicode)]
  static extern uint PdhOpenQueryW(string szDataSource, IntPtr dwUserData, out IntPtr phQuery);
  [DllImport("pdh.dll", CharSet=CharSet.Unicode)]
  static extern uint PdhAddEnglishCounterW(IntPtr hQuery, string szFullCounterPath, IntPtr dwUserData, out IntPtr phCounter);
  [DllImport("pdh.dll")]
  static extern uint PdhCollectQueryData(IntPtr hQuery);
  [DllImport("pdh.dll", CharSet=CharSet.Unicode)]
  static extern uint PdhGetFormattedCounterArrayW(IntPtr hCounter, uint dwFormat, ref uint lpdwBufferSize, out uint lpdwItemCount, IntPtr itemBuffer);
  [DllImport("pdh.dll")]
  static extern uint PdhGetFormattedCounterValue(IntPtr hCounter, uint dwFormat, IntPtr lpdwType, out HudPdhValue pvValue);
  [DllImport("pdh.dll")]
  static extern uint PdhCloseQuery(IntPtr hQuery);

  const uint PDH_FMT_DOUBLE = 0x00000200;
  const uint PDH_FMT_NOCAP100 = 0x00008000;
  const uint PDH_MORE_DATA = 0x800007D2;

  [StructLayout(LayoutKind.Sequential)]
  public struct HudPdhValue {
    public uint CStatus;
    public uint Pad;
    public double Value;
  }

  public static IntPtr Open() {
    IntPtr q;
    uint st = PdhOpenQueryW(null, IntPtr.Zero, out q);
    if (st != 0) throw new Exception("PdhOpenQuery failed: " + st);
    return q;
  }

  public static IntPtr Add(IntPtr q, string path) {
    IntPtr c;
    uint st = PdhAddEnglishCounterW(q, path, IntPtr.Zero, out c);
    return st == 0 ? c : IntPtr.Zero;
  }

  public static void Collect(IntPtr q) {
    PdhCollectQueryData(q);
  }

  public static void Close(IntPtr q) {
    if (q != IntPtr.Zero) PdhCloseQuery(q);
  }

  public static double Single(IntPtr c, bool nocap) {
    if (c == IntPtr.Zero) return 0;
    HudPdhValue v;
    uint fmt = PDH_FMT_DOUBLE;
    if (nocap) fmt |= PDH_FMT_NOCAP100;
    uint st = PdhGetFormattedCounterValue(c, fmt, IntPtr.Zero, out v);
    return st == 0 ? v.Value : 0;
  }

  public static List<KeyValuePair<string,double>> Array(IntPtr c) {
    var list = new List<KeyValuePair<string,double>>();
    if (c == IntPtr.Zero) return list;
    uint size = 0;
    uint count = 0;
    uint st = PdhGetFormattedCounterArrayW(c, PDH_FMT_DOUBLE | PDH_FMT_NOCAP100, ref size, out count, IntPtr.Zero);
    if (st != PDH_MORE_DATA || size == 0) return list;
    IntPtr buf = Marshal.AllocHGlobal((int)size);
    try {
      st = PdhGetFormattedCounterArrayW(c, PDH_FMT_DOUBLE | PDH_FMT_NOCAP100, ref size, out count, buf);
      if (st != 0) return list;
      int itemSize = IntPtr.Size + 16;
      for (int i = 0; i < (int)count; i++) {
        IntPtr item = IntPtr.Add(buf, i * itemSize);
        IntPtr namePtr = Marshal.ReadIntPtr(item);
        string name = Marshal.PtrToStringUni(namePtr);
        uint status = (uint)Marshal.ReadInt32(item, IntPtr.Size);
        double val = BitConverter.Int64BitsToDouble(Marshal.ReadInt64(item, IntPtr.Size + 8));
        if (status == 0 && name != null) {
          list.Add(new KeyValuePair<string,double>(name, val));
        }
      }
    } finally {
      Marshal.FreeHGlobal(buf);
    }
    return list;
  }
}

[StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
public struct HudDxgiDesc1 {
  [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string Description;
  public uint VendorId;
  public uint DeviceId;
  public uint SubSysId;
  public uint Revision;
  public UIntPtr DedicatedVideoMemory;
  public UIntPtr DedicatedSystemMemory;
  public UIntPtr SharedSystemMemory;
  public long AdapterLuid;
  public uint Flags;
}

[ComImport, Guid("770aae78-f26f-4dba-a829-253c83d1b387"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IHudDxgiFactory1 {
  void SetPrivateData();
  void SetPrivateDataInterface();
  void GetPrivateData();
  void GetParent();
  [PreserveSig] int EnumAdapters(uint adapter, out IntPtr ppAdapter);
  [PreserveSig] int MakeWindowAssociation(IntPtr hwnd, uint flags);
  [PreserveSig] int GetWindowAssociation(out IntPtr hwnd);
  [PreserveSig] int CreateSwapChain(IntPtr device, IntPtr desc, out IntPtr swapChain);
  [PreserveSig] int CreateSoftwareAdapter(IntPtr module, out IntPtr adapterOut);
  [PreserveSig] int EnumAdapters1(uint adapter, out IHudDxgiAdapter1 ppAdapter);
  [PreserveSig] int IsCurrent();
}

[ComImport, Guid("29038f61-3839-4626-91fd-086879011a05"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IHudDxgiAdapter1 {
  void SetPrivateData();
  void SetPrivateDataInterface();
  void GetPrivateData();
  void GetParent();
  [PreserveSig] int EnumOutputs(uint output, out IntPtr ppOutput);
  [PreserveSig] int GetDesc(IntPtr desc);
  [PreserveSig] int CheckInterfaceSupport(ref Guid guid, out long umdVersion);
  [PreserveSig] int GetDesc1(out HudDxgiDesc1 desc);
}

public class HudGpuAdapter {
  public string Name;
  public string Luid;
  public ulong DedicatedVideoMemory;
  public ulong SharedSystemMemory;
  public uint VendorId;
}

public static class HudDxgi {
  [DllImport("dxgi.dll")]
  static extern int CreateDXGIFactory1(ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IHudDxgiFactory1 factory);

  public static List<HudGpuAdapter> List() {
    var list = new List<HudGpuAdapter>();
    Guid guid = new Guid("770aae78-f26f-4dba-a829-253c83d1b387");
    IHudDxgiFactory1 factory;
    if (CreateDXGIFactory1(ref guid, out factory) != 0) return list;
    for (uint i = 0; ; i++) {
      IHudDxgiAdapter1 adapter;
      if (factory.EnumAdapters1(i, out adapter) != 0) break;
      HudDxgiDesc1 desc;
      if (adapter.GetDesc1(out desc) == 0) {
        var info = new HudGpuAdapter();
        info.Name = desc.Description;
        uint high = (uint)(desc.AdapterLuid >> 32);
        uint low = (uint)(desc.AdapterLuid & 0xffffffffL);
        info.Luid = string.Format("luid_0x{0:X8}_0x{1:X8}", high, low);
        info.DedicatedVideoMemory = desc.DedicatedVideoMemory.ToUInt64();
        info.SharedSystemMemory = desc.SharedSystemMemory.ToUInt64();
        info.VendorId = desc.VendorId;
        list.Add(info);
      }
    }
    return list;
  }
}
'@

Add-Type -TypeDefinition $nativeSource

function Clamp-Value([double]$value, [double]$min, [double]$max) {
  if ($value -lt $min) { return $min }
  if ($value -gt $max) { return $max }
  return $value
}

function Save-Snapshot([string]$json) {
  $enc = New-Object System.Text.UTF8Encoding($false)
  $tmp = "$OutFile.tmp"
  [System.IO.File]::WriteAllText($tmp, $json, $enc)
  if (Test-Path -LiteralPath $OutFile) {
    try {
      [System.IO.File]::Replace($tmp, $OutFile, $null)
      return
    } catch {
      Copy-Item -LiteralPath $tmp -Destination $OutFile -Force
      Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
      return
    }
  }
  Move-Item -LiteralPath $tmp -Destination $OutFile -Force
}

function Write-CollectorError([string]$message) {
  try {
    $stamp = (Get-Date).ToString('o')
    Add-Content -LiteralPath "$OutFile.error.log" -Value "[$stamp] $message" -Encoding UTF8
  } catch {}
}

# Static host info
$cpuInfo = Get-CimInstance Win32_Processor | Select-Object -First 1
$cpuName = ([string]$cpuInfo.Name) -replace '\s+@.*$', ''
$logicalCount = [int]$cpuInfo.NumberOfLogicalProcessors
$fallbackFreqGHz = if ($cpuInfo.MaxClockSpeed) { [double]$cpuInfo.MaxClockSpeed / 1000.0 } else { 3.0 }
$osInfo = Get-CimInstance Win32_OperatingSystem
$hostLabel = ([string]$osInfo.Caption) -replace '^Microsoft\s+', ''
$ramTotalGB = [math]::Round([double]$osInfo.TotalVisibleMemorySize / 1024.0 / 1024.0, 1)
$lastBoot = $osInfo.LastBootUpTime

# Pick the primary GPU from DXGI (discrete VRAM first, then integrated shared
# memory). Virtual display adapters are skipped on every vendor's machines.
$gpuAdapters = @()
try {
  $gpuAdapters = @([HudDxgi]::List() | Where-Object {
    $_.Name -and
      $_.Name -notmatch '(?i)Microsoft Basic|Parsec Virtual|Virtual Display|Remote Desktop' -and
      ($_.DedicatedVideoMemory -gt 0 -or $_.SharedSystemMemory -gt 0)
  })
} catch {
  Write-CollectorError "DXGI probe failed: $($_.Exception.Message)"
}
$gpuAdapters = @($gpuAdapters | Sort-Object -Property `
    @{ Expression = 'DedicatedVideoMemory'; Descending = $true }, `
    @{ Expression = 'SharedSystemMemory'; Descending = $true })

if ($gpuAdapters.Count -eq 0) {
  try {
    $vc = Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -and $_.Name -notmatch '(?i)Microsoft Basic|Parsec Virtual|Virtual Display|Remote Desktop' } |
      Select-Object -First 1
    if ($vc) {
      $gpuAdapters = @([pscustomobject]@{
        Name = [string]$vc.Name
        Luid = ''
        DedicatedVideoMemory = [uint64]([double]($vc.AdapterRAM))
        SharedSystemMemory = [uint64]0
        VendorId = [uint32]0
      })
    }
  } catch {}
}

# Optional NVIDIA telemetry through nvidia-smi (ships with every NVIDIA driver,
# no admin rights needed, exposes temperature / clock / power / fan).
$nvidiaSmi = $null
try {
  $smiCmd = Get-Command 'nvidia-smi' -ErrorAction SilentlyContinue
  if ($smiCmd) {
    $nvidiaSmi = $smiCmd.Source
  } else {
    $candidate = Join-Path $env:ProgramFiles 'NVIDIA Corporation\NVSMI\nvidia-smi.exe'
    if (Test-Path -LiteralPath $candidate) { $nvidiaSmi = $candidate }
  }
} catch {}

function Convert-ToNullableDouble([string]$raw) {
  $text = $raw.Trim()
  if (-not $text -or $text -match '(?i)^\[?n/?a\]?$' -or $text -match '(?i)^not supported$') { return $null }
  $match = [regex]::Match($text, '-?\d+(\.\d+)?')
  if (-not $match.Success) { return $null }
  $parsed = 0.0
  if ([double]::TryParse($match.Value, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$parsed)) {
    return $parsed
  }
  return $null
}

function Get-NvidiaMetrics([string]$smiPath, [int]$index) {
  if (-not $smiPath) { return $null }
  try {
    $fields = 'name,utilization.gpu,memory.used,memory.total,temperature.gpu,clocks.gr,power.draw,fan.speed'
    $lines = @(& $smiPath "--query-gpu=$fields" '--format=csv,noheader,nounits' 2>$null)
    if (-not $lines -or $lines.Count -eq 0) { return $null }
    $line = if ($index -ge 0 -and $index -lt $lines.Count) { [string]$lines[$index] } else { [string]$lines[0] }
    $parts = $line -split ','
    if ($parts.Count -lt 8) { return $null }
    return @{
      name = $parts[0].Trim()
      usage = Convert-ToNullableDouble $parts[1]
      memoryUsed = Convert-ToNullableDouble $parts[2]
      memoryTotal = Convert-ToNullableDouble $parts[3]
      temp = Convert-ToNullableDouble $parts[4]
      clock = Convert-ToNullableDouble $parts[5]
      power = Convert-ToNullableDouble $parts[6]
      fan = Convert-ToNullableDouble $parts[7]
    }
  } catch {
    return $null
  }
}

# Optional LibreHardwareMonitor / OpenHardwareMonitor sensor bridge. When the
# user runs one of those as admin, it exposes CPU package temp for both AMD and
# Intel CPUs plus AMD/NVIDIA GPU temp, fan, clock and power over WMI.
$lhmNamespace = $null
foreach ($ns in @('root/LibreHardwareMonitor', 'root/OpenHardwareMonitor')) {
  try {
    $null = Get-CimInstance -Namespace $ns -ClassName Sensor -Filter "SensorType='Temperature'" -ErrorAction Stop |
      Select-Object -First 1
    $lhmNamespace = $ns
    break
  } catch {}
}

function Get-LhmSensors([string]$ns) {
  if (-not $ns) { return $null }
  try {
    $sensors = @(Get-CimInstance -Namespace $ns -ClassName Sensor -ErrorAction Stop)
    $result = @{
      cpuTemp = $null
      gpuTemp = $null
      gpuFan = $null
      gpuClock = $null
      gpuPower = $null
      fanUnit = 'rpm'
    }
    $cpuTemps = @()
    $gpuTemps = @()
    foreach ($s in $sensors) {
      $identifier = [string]$s.Identifier
      $name = [string]$s.Name
      $type = [string]$s.SensorType
      $value = 0.0
      try { $value = [double]$s.Value } catch { continue }
      if ($type -eq 'Temperature') {
        if ($value -gt -20 -and $value -lt 125) {
          if ($identifier -match '^/(intelcpu|amdcpu)/') {
            $cpuTemps += [pscustomobject]@{ Name = $name; Value = $value }
          } elseif ($identifier -match '^/gpu') {
            $gpuTemps += [pscustomobject]@{ Name = $name; Value = $value }
          }
        }
      } elseif ($identifier -match '^/gpu') {
        if ($type -eq 'Fan' -and $value -gt 0) {
          if ($name -match '(?i)gpu|fan') { $result.gpuFan = [math]::Round($value, 0) }
        } elseif ($type -eq 'Clock' -and $value -gt 0) {
          if ($name -match '(?i)core|graphics|gpu') { $result.gpuClock = [math]::Round($value, 0) }
        } elseif ($type -eq 'Power' -and $value -gt 0) {
          if ($name -match '(?i)gpu') { $result.gpuPower = [math]::Round($value, 1) }
        }
      }
    }
    if ($cpuTemps.Count -gt 0) {
      $preferred = @($cpuTemps | Where-Object { $_.Name -match '(?i)package|tctl|tdie|t die|core max' })
      $pool = if ($preferred.Count -gt 0) { $preferred } else { $cpuTemps }
      $result.cpuTemp = [math]::Round(($pool | Measure-Object -Property Value -Maximum).Maximum, 1)
    }
    if ($gpuTemps.Count -gt 0) {
      $preferred = @($gpuTemps | Where-Object { $_.Name -match '(?i)gpu core|gpu temp|edge' })
      $pool = if ($preferred.Count -gt 0) { $preferred } else { $gpuTemps }
      $result.gpuTemp = [math]::Round(($pool | Measure-Object -Property Value -Maximum).Maximum, 1)
    }
    return $result
  } catch {
    return $null
  }
}

# Open one PDH query for everything rate-based
$query = [HudPdh]::Open()
$cCpu = [HudPdh]::Add($query, '\Processor Information(_Total)\% Processor Time')
$cFreq = [HudPdh]::Add($query, '\Processor Information(_Total)\Processor Frequency')
$cPerf = [HudPdh]::Add($query, '\Processor Information(_Total)\% Processor Performance')
$cAvail = [HudPdh]::Add($query, '\Memory\Available MBytes')
$cGpuMem = [HudPdh]::Add($query, '\GPU Adapter Memory(*)\Dedicated Usage')
$cGpuEng = [HudPdh]::Add($query, '\GPU Engine(*)\Utilization Percentage')
$cTempHi = [HudPdh]::Add($query, '\Thermal Zone Information(*)\High Precision Temperature')
$cTemp = [HudPdh]::Add($query, '\Thermal Zone Information(*)\Temperature')
$cNetR = [HudPdh]::Add($query, '\Network Interface(*)\Bytes Received/sec')
$cNetS = [HudPdh]::Add($query, '\Network Interface(*)\Bytes Sent/sec')

# Warm the PDH query so the first snapshot has valid delta values
[HudPdh]::Collect($query)
Start-Sleep -Milliseconds 1000

# Resolve chosen GPU against live PDH adapter memory instances
$gpuName = 'GPU'
$gpuLuid = ''
$gpuVramTotalGB = 0.0
try {
  $memInstances = [HudPdh]::Array($cGpuMem)
  $matched = $null
  foreach ($adapter in $gpuAdapters) {
    $prefix = "$($adapter.Luid)_phys_0"
    $found = $false
    foreach ($kv in $memInstances) {
      if ($kv.Key -like "$prefix*") { $found = $true; break }
    }
    if ($found) { $matched = $adapter; break }
  }
  if (-not $matched -and $gpuAdapters.Count -gt 0) { $matched = $gpuAdapters[0] }
  if ($matched) {
    $gpuName = $matched.Name
    $gpuLuid = $matched.Luid
    $gpuVramTotalGB = [math]::Round([double]$matched.DedicatedVideoMemory / 1GB, 1)
    if ($gpuVramTotalGB -le 0 -and $matched.SharedSystemMemory -gt 0) {
      $gpuVramTotalGB = [math]::Round([double]$matched.SharedSystemMemory / 1GB, 1)
    }
  }
} catch {
  Write-CollectorError "GPU resolve failed: $($_.Exception.Message)"
}

# Resolve an NVIDIA nvidia-smi index for the selected adapter name (multi-GPU
# machines). When the chosen GPU is not NVIDIA the index stays -1.
$nvidiaIndex = -1
if ($nvidiaSmi) {
  try {
    $smiNames = @(& $nvidiaSmi '--query-gpu=name' '--format=csv,noheader' 2>$null)
    if ($smiNames.Count -gt 0) {
      for ($i = 0; $i -lt $smiNames.Count; $i++) {
        $candidate = ([string]$smiNames[$i]).Trim()
        if ($candidate -eq $gpuName -or $gpuName -match [regex]::Escape($candidate) -or $candidate -match [regex]::Escape($gpuName)) {
          $nvidiaIndex = $i
          break
        }
      }
    }
  } catch {
    $nvidiaSmi = $null
  }
}

# Rolling histories (seeded with the first real reading)
$histCpu = New-Object System.Collections.Generic.List[double]
$histRam = New-Object System.Collections.Generic.List[double]
$histGpu = New-Object System.Collections.Generic.List[double]
$histNetDown = New-Object System.Collections.Generic.List[double]
$histNetUp = New-Object System.Collections.Generic.List[double]

function Push-History($list, [double]$value) {
  $list.Add([math]::Round($value, 2))
  while ($list.Count -gt $HistoryLength) { $list.RemoveAt(0) }
}

$prevProcCpu = @{}
$prevProcTime = $null
$iteration = 0

try {
  while ($true) {
    $tick = [System.Diagnostics.Stopwatch]::StartNew()
    $now = Get-Date
    $iteration++

    if ($ParentPid -gt 0 -and ($iteration % 5) -eq 1) {
      $alive = $false
      try {
        $parent = [System.Diagnostics.Process]::GetProcessById($ParentPid)
        $alive = -not $parent.HasExited
      } catch {
        $alive = $false
      }
      if (-not $alive) { break }
    }

    try {
      [HudPdh]::Collect($query)

      # CPU
      $cpuPct = Clamp-Value ([HudPdh]::Single($cCpu, $false)) 0 100
      $freqBase = [HudPdh]::Single($cFreq, $false)
      $perfPct = [HudPdh]::Single($cPerf, $true)
      if ($freqBase -le 0) { $freqBase = $fallbackFreqGHz * 1000.0 }
      $perfScale = if ($perfPct -gt 0) { $perfPct / 100.0 } else { 1.0 }
      $cpuGHz = Clamp-Value (($freqBase * $perfScale) / 1000.0) 0.4 6.5

      # RAM
      $availMB = [HudPdh]::Single($cAvail, $false)
      $ramUsedGB = Clamp-Value ($ramTotalGB - ($availMB / 1024.0)) 0.1 $ramTotalGB
      $ramPct = if ($ramTotalGB -gt 0) { ($ramUsedGB / $ramTotalGB) * 100.0 } else { 0.0 }

      # Optional sensor bridge readings (LHM/OHM for AMD+Intel CPUs and AMD/NVIDIA
      # GPUs, nvidia-smi for NVIDIA cards on machines without LHM).
      $lhm = Get-LhmSensors $lhmNamespace
      $nvidia = if ($nvidiaIndex -ge 0) { Get-NvidiaMetrics $nvidiaSmi $nvidiaIndex } else { $null }

      # CPU temperature: true package sensor when available, otherwise fall back
      # to the ACPI thermal zone reported by Windows.
      $cpuTempOut = $null
      if ($lhm -and $lhm.cpuTemp -ne $null) {
        $cpuTempOut = [double]$lhm.cpuTemp
      } else {
        try {
          $temps = [HudPdh]::Array($cTempHi)
          $best = $null
          foreach ($kv in $temps) {
            if ($kv.Value -gt 0 -and ($best -eq $null -or $kv.Value -gt $best)) { $best = $kv.Value }
          }
          if ($best -ne $null) {
            $celsius = ($best / 10.0) - 273.15
            if ($celsius -gt -20 -and $celsius -lt 125) { $cpuTempOut = [math]::Round($celsius, 1) }
          } else {
            $temps = [HudPdh]::Array($cTemp)
            foreach ($kv in $temps) {
              if ($kv.Value -gt 0 -and ($best -eq $null -or $kv.Value -gt $best)) { $best = $kv.Value }
            }
            if ($best -ne $null) {
              $celsius = $best - 273.15
              if ($celsius -gt -20 -and $celsius -lt 125) { $cpuTempOut = [math]::Round($celsius, 1) }
            }
          }
        } catch {}
      }

      # GPU usage (max across engine groups for the selected adapter)
      $gpuUsage = 0.0
      $vramUsedGB = 0.0
      try {
        $mem = [HudPdh]::Array($cGpuMem)
        if ($gpuLuid) {
          $prefix = "$($gpuLuid)_phys_0"
          foreach ($kv in $mem) {
            if ($kv.Key -like "$prefix*") {
              $vramUsedGB = [double]$kv.Value / 1GB
              break
            }
          }
          if ($gpuVramTotalGB -le 0 -and $vramUsedGB -gt 0) {
            $gpuVramTotalGB = [math]::Ceiling($vramUsedGB)
          }
          $eng = [HudPdh]::Array($cGpuEng)
          $groups = @{}
          foreach ($kv in $eng) {
            if ($kv.Key.IndexOf($gpuLuid, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) { continue }
            $typeIdx = $kv.Key.IndexOf('_engtype_')
            if ($typeIdx -lt 0) { continue }
            $engineType = $kv.Key.Substring($typeIdx + 9)
            if (-not $groups.ContainsKey($engineType)) { $groups[$engineType] = 0.0 }
            $groups[$engineType] = [double]$groups[$engineType] + [double]$kv.Value
          }
          foreach ($sum in $groups.Values) {
            if ($sum -gt $gpuUsage) { $gpuUsage = $sum }
          }
          $gpuUsage = Clamp-Value $gpuUsage 0 100
        }
      } catch {
        Write-CollectorError "GPU counters failed: $($_.Exception.Message)"
      }

      # NVIDIA cards: nvidia-smi covers machines where Windows PDH has no adapter
      # match (hybrid laptop setups, older drivers) and adds die sensors.
      if ($nvidia) {
        if (-not $gpuLuid -and $nvidia.usage -ne $null) {
          $gpuUsage = Clamp-Value ([double]$nvidia.usage) 0 100
        }
        if ($vramUsedGB -le 0 -and $nvidia.memoryUsed -ne $null) {
          $vramUsedGB = [double]$nvidia.memoryUsed / 1024.0
        }
        if ($gpuVramTotalGB -le 0 -and $nvidia.memoryTotal -ne $null) {
          $gpuVramTotalGB = [math]::Round([double]$nvidia.memoryTotal / 1024.0, 1)
        }
        if (-not $gpuName -or $gpuName -eq 'GPU') { $gpuName = [string]$nvidia.name }
      }

      $gpuTempOut = $null
      $gpuClockOut = $null
      $gpuPowerOut = $null
      $gpuFanOut = $null
      if ($lhm) {
        if ($lhm.gpuTemp -ne $null) { $gpuTempOut = [double]$lhm.gpuTemp }
        if ($lhm.gpuClock -ne $null) { $gpuClockOut = [double]$lhm.gpuClock }
        if ($lhm.gpuPower -ne $null) { $gpuPowerOut = [double]$lhm.gpuPower }
        if ($lhm.gpuFan -ne $null) { $gpuFanOut = [double]$lhm.gpuFan }
      }
      if ($nvidia) {
        if ($nvidia.temp -ne $null) { $gpuTempOut = [double]$nvidia.temp }
        if ($nvidia.clock -ne $null) { $gpuClockOut = [double]$nvidia.clock }
        if ($nvidia.power -ne $null) { $gpuPowerOut = [double]$nvidia.power }
        if ($nvidia.fan -ne $null) { $gpuFanOut = [double]$nvidia.fan }
      }

      # Network throughput in Mb/s
      $rxBytes = 0.0
      $txBytes = 0.0
      try {
        $rx = [HudPdh]::Array($cNetR)
        $tx = [HudPdh]::Array($cNetS)
        foreach ($kv in $rx) {
          if ($kv.Key -match '(?i)loopback|isatap|teredo|pseudo') { continue }
          $rxBytes += [double]$kv.Value
        }
        foreach ($kv in $tx) {
          if ($kv.Key -match '(?i)loopback|isatap|teredo|pseudo') { continue }
          $txBytes += [double]$kv.Value
        }
      } catch {}
      $netDownMbps = [math]::Max(0.0, ($rxBytes * 8.0) / 1000000.0)
      $netUpMbps = [math]::Max(0.0, ($txBytes * 8.0) / 1000000.0)

      # Processes (CPU% from total-processor-time delta, RAM from working set)
      $elapsed = 1.0
      if ($prevProcTime -ne $null) { $elapsed = ($now - $prevProcTime).TotalSeconds }
      $exclude = @('Idle', 'System Idle Process')
      $rawProcs = @(Get-Process -ErrorAction SilentlyContinue)
      $nextProcCpu = @{}
      $agg = @{}
      foreach ($p in $rawProcs) {
        try {
          $procId = $p.Id
          if ($procId -eq $PID -or $procId -eq 0) { continue }
          $procName = [string]$p.ProcessName
          if (-not $procName -or $exclude -contains $procName) { continue }
          $cpuSec = 0.0
          try {
            if ($null -ne $p.CPU) { $cpuSec = [double]$p.CPU }
          } catch {}
          $nextProcCpu[$procId] = $cpuSec
          $ws = 0.0
          try { $ws = [double]$p.WorkingSet64 } catch {}
          $pct = 0.0
          if ($prevProcTime -ne $null -and $elapsed -gt 0.1 -and $prevProcCpu.ContainsKey($procId)) {
            $delta = $cpuSec - [double]$prevProcCpu[$procId]
            if ($delta -gt 0) {
              $pct = ($delta / $elapsed / $logicalCount) * 100.0
            }
          }
          $pct = Clamp-Value $pct 0 100
          $key = $procName.ToLowerInvariant()
          if (-not $agg.ContainsKey($key)) {
            $agg[$key] = @{
              name = $procName
              pid = $procId
              cpu = 0.0
              bytes = 0.0
              maxBytes = 0.0
            }
          }
          $entry = $agg[$key]
          $entry.cpu = [double]$entry.cpu + $pct
          $entry.bytes = [double]$entry.bytes + $ws
          if ($ws -gt [double]$entry.maxBytes) {
            $entry.maxBytes = $ws
            $entry.pid = $procId
          }
        } catch {}
      }
      $prevProcCpu = $nextProcCpu
      $prevProcTime = $now

      $allProcs = @()
      foreach ($entry in $agg.Values) {
        $allProcs += [pscustomobject]@{
          pid = [int]$entry.pid
          name = [string]$entry.name
          cpu = [math]::Min(100.0, [math]::Max(0.0, [double]$entry.cpu))
          ram = [double]$entry.bytes / 1GB
        }
      }
      $topCpu = @($allProcs | Sort-Object -Property cpu -Descending | Select-Object -First 12)
      $topRam = @($allProcs | Sort-Object -Property ram -Descending | Select-Object -First 12)
      $merged = @{}
      foreach ($item in $topCpu) { $merged[$item.name.ToLowerInvariant()] = $item }
      foreach ($item in $topRam) {
        $k = $item.name.ToLowerInvariant()
        if (-not $merged.ContainsKey($k)) { $merged[$k] = $item }
      }
      $procOut = @(
        $merged.Values |
          Sort-Object -Property cpu -Descending |
          ForEach-Object {
            [pscustomobject]@{
              pid = [int]$_.pid
              name = [string]$_.name
              cpu = [math]::Round([double]$_.cpu, 1)
              ram = [math]::Round([double]$_.ram, 2)
            }
          }
      )

      # Drives
      $drivesOut = @()
      try {
        $disks = @(Get-CimInstance Win32_LogicalDisk -Filter "DriveType=2 OR DriveType=3" -ErrorAction SilentlyContinue)
        foreach ($disk in ($disks | Sort-Object DeviceID)) {
          if ($null -eq $disk.Size -or $disk.Size -le 0) { continue }
          $label = if ($disk.VolumeName) { [string]$disk.VolumeName } else { 'Local Disk' }
          $fs = if ($disk.FileSystem) { [string]$disk.FileSystem } else { 'Unknown' }
          $totalGB = [double]$disk.Size / 1GB
          $freeGB = [double]$disk.FreeSpace / 1GB
          $drivesOut += [pscustomobject]@{
            id = [string]$disk.DeviceID
            label = $label
            filesystem = $fs
            used = [math]::Round($totalGB - $freeGB, 1)
            total = [math]::Round($totalGB, 1)
          }
        }
      } catch {
        Write-CollectorError "Disk query failed: $($_.Exception.Message)"
      }

      # Histories
      if ($histCpu.Count -eq 0) {
        for ($i = 0; $i -lt $HistoryLength; $i++) {
          $histCpu.Add([math]::Round($cpuPct, 2))
          $histRam.Add([math]::Round($ramPct, 2))
          $histGpu.Add([math]::Round($gpuUsage, 2))
          $histNetDown.Add([math]::Round($netDownMbps, 2))
          $histNetUp.Add([math]::Round($netUpMbps, 2))
        }
      } else {
        Push-History $histCpu $cpuPct
        Push-History $histRam $ramPct
        Push-History $histGpu $gpuUsage
        Push-History $histNetDown $netDownMbps
        Push-History $histNetUp $netUpMbps
      }

      $uptimeSec = [math]::Max(0, [int](($now - $lastBoot).TotalSeconds))

      $snapshot = [ordered]@{
        available = $true
        metrics = [ordered]@{
          live = $true
          hostLabel = $hostLabel
          cpuName = $cpuName
          cpu = [math]::Round($cpuPct, 1)
          cpuFreq = [math]::Round($cpuGHz, 2)
          cpuTemp = $cpuTempOut
          ramUsed = [math]::Round($ramUsedGB, 1)
          ramTotal = [math]::Round($ramTotalGB, 1)
          gpu = [ordered]@{
            name = $gpuName
            usage = [math]::Round($gpuUsage, 1)
            memoryUsed = [math]::Round($vramUsedGB, 1)
            memoryTotal = [math]::Round($gpuVramTotalGB, 1)
            temp = $gpuTempOut
            clock = $gpuClockOut
            power = $gpuPowerOut
            fan = $gpuFanOut
            fanUnit = $(if ($nvidia -and $nvidia.fan -ne $null) { 'percent' } else { 'rpm' })
          }
          drives = @($drivesOut)
          netUp = [math]::Round($netUpMbps, 2)
          netDown = [math]::Round($netDownMbps, 2)
          uptimeSec = $uptimeSec
          processes = @($procOut)
          history = @($histCpu)
          ramHistory = @($histRam)
          gpuHistory = @($histGpu)
          netDownHistory = @($histNetDown)
          netUpHistory = @($histNetUp)
        }
      }

      $json = ConvertTo-Json -InputObject $snapshot -Depth 8 -Compress
      Save-Snapshot $json
    } catch {
      Write-CollectorError $_.Exception.Message
    }

    $remaining = $IntervalMs - [int]$tick.ElapsedMilliseconds
    if ($remaining -gt 30) { Start-Sleep -Milliseconds $remaining }
  }
} finally {
  [HudPdh]::Close($query)
}
