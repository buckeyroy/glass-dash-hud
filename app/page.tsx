import {
  LayoutDashboard,
  Mail,
  MessageSquare,
  Calendar,
  CheckSquare,
  Settings,
  Search,
  Bell,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ActivityChart } from "@/components/charts/activity-chart";
import { RadialProgress } from "@/components/charts/radial-progress";
import { MiniDonut } from "@/components/charts/mini-donut";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: Mail, label: "Email", active: false },
  { icon: MessageSquare, label: "Chat", active: false },
  { icon: Calendar, label: "Calendar", active: false },
  { icon: CheckSquare, label: "Tasks", active: false },
  { icon: Settings, label: "Settings", active: false },
];

const stats = [
  {
    value: "5,212",
    label: "Total interactions",
    change: "+12%",
    chart: "donut",
  },
  {
    value: "R46",
    label: "Response rate",
    change: "+5%",
    icon: TrendingUp,
    iconColor: "text-green-400",
  },
  {
    value: "2,236",
    label: "Active users",
    change: "+8%",
    icon: Users,
    iconColor: "text-orange-400",
  },
];

const apps = [
  {
    title: "Email",
    accent: "bg-blue-400",
    icon: Mail,
    rows: [
      { line1: "Design team", line2: "Q3 dashboard review", meta: "9:41 AM" },
      { line1: "Sarah Chen", line2: "Figma file comments", meta: "10:15 AM" },
    ],
  },
  {
    title: "Chat",
    accent: "bg-green-400",
    icon: MessageSquare,
    rows: [
      { line1: "Product squad", line2: "Launch plan looks solid", meta: "2m" },
      { line1: "Liam Park", line2: "Can you review the PR?", meta: "12m" },
    ],
  },
  {
    title: "Calendar",
    accent: "bg-orange-400",
    icon: Calendar,
    rows: [
      { line1: "Standup", line2: "9:00 AM · 30 min", meta: "Today" },
      { line1: "Design critique", line2: "11:00 AM · 1 hr", meta: "Today" },
    ],
  },
  {
    title: "Tasks",
    accent: "bg-purple-400",
    icon: CheckSquare,
    rows: [
      { line1: "Update onboarding flow", line2: "In progress", meta: "Due 2pm" },
      { line1: "Fix navigation bug", line2: "Done", meta: "Yesterday" },
    ],
  },
];

export default function Home() {
  return (
    <div className="relative flex h-screen w-full items-center justify-center overflow-hidden">
      {/* Background gradient and orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(135deg, #2d0b59 0%, #1e2e73 50%, #0d4d66 100%)",
          }}
        />
        <div className="absolute left-[100px] top-[100px] h-[400px] w-[400px] rounded-full bg-purple-600/35 blur-[80px]" />
        <div className="absolute bottom-[50px] right-[100px] h-[350px] w-[350px] rounded-full bg-cyan-600/35 blur-[80px]" />
        <div className="absolute right-[300px] top-[-50px] h-[300px] w-[300px] rounded-full bg-pink-600/30 blur-[80px]" />
      </div>

      {/* Dashboard */}
      <main className="flex h-screen w-full flex-col gap-5 overflow-auto p-4 lg:h-[820px] lg:w-[1360px] lg:max-h-[calc(100vh-80px)] lg:max-w-[calc(100vw-80px)] lg:flex-row lg:overflow-visible lg:p-0">
        {/* Sidebar */}
        <aside className="glass-strong flex shrink-0 flex-col justify-between rounded-3xl p-5 lg:w-[220px]">
          <div className="space-y-8">
            <h1 className="text-[22px] font-bold text-white">Apex</h1>
            <nav className="flex flex-col gap-2">
              {navItems.map((item) => (
                <a
                  key={item.label}
                  href="#"
                  className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all ${
                    item.active
                      ? "bg-cyan-500/20 font-semibold text-cyan-50 shadow-[0_0_20px_rgba(34,211,238,0.25)] ring-1 ring-cyan-300/30"
                      : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <item.icon
                    className={`h-4 w-4 transition-colors ${
                      item.active ? "text-cyan-300" : "text-white/60 group-hover:text-white"
                    }`}
                  />
                  {item.label}
                </a>
              ))}
            </nav>
          </div>

          <div className="glass-subtle flex items-center gap-3 rounded-2xl p-3">
            <Avatar className="h-8 w-8 border border-white/20">
              <AvatarFallback className="bg-blue-300 text-xs font-semibold text-slate-900">
                AM
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="text-[13px] font-semibold text-white">
                Alex Morgan
              </span>
              <span className="text-[11px] text-white/65">Pro Member</span>
            </div>
          </div>
        </aside>

        {/* Content area */}
        <section className="flex min-w-0 flex-1 flex-col gap-5">
          {/* Header */}
          <header className="glass flex h-16 shrink-0 items-center justify-between rounded-2xl px-6">
            <div className="flex flex-col">
              <span className="text-lg font-semibold text-white">
                Good evening, Alex
              </span>
              <span className="text-[13px] text-white/65">
                Wednesday, Sep 9 · 3 tasks remaining
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="glass-subtle flex h-10 w-[180px] items-center gap-2 rounded-full px-3.5 lg:w-[200px]">
                <Search className="h-4 w-4 text-white/55" />
                <Input
                  placeholder="Search apps..."
                  className="h-full border-0 bg-transparent p-0 text-[13px] text-white placeholder:text-white/55 focus-visible:ring-0"
                />
              </div>
              <div className="relative">
                <Bell className="h-5 w-5 text-white/80" />
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-400" />
              </div>
              <Avatar className="h-9 w-9 border border-white/20">
                <AvatarFallback className="bg-blue-300 text-xs font-semibold text-slate-900">
                  AM
                </AvatarFallback>
              </Avatar>
            </div>
          </header>

          {/* Stats row */}
          <div className="grid shrink-0 grid-cols-1 gap-4 sm:grid-cols-3">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="glass flex items-center justify-between rounded-[20px] p-5"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-[13px] text-white/65">{stat.label}</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[26px] font-bold leading-none text-white">
                      {stat.value}
                    </span>
                    <span className="text-xs font-medium text-green-400">
                      {stat.change}
                    </span>
                  </div>
                </div>
                {stat.chart === "donut" ? (
                  <MiniDonut />
                ) : stat.icon ? (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/8">
                    <stat.icon className={`h-5 w-5 ${stat.iconColor}`} />
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {/* Analytics row */}
          <div className="grid shrink-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="glass flex flex-col gap-3 rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Zap className="h-4 w-4 text-cyan-300" />
                  <span className="font-semibold text-white">Activity</span>
                </div>
                <span className="text-xs text-white/55">Last 7 days</span>
              </div>
              <ActivityChart />
            </div>

            <div className="glass flex flex-col gap-3 rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-full bg-gradient-to-br from-cyan-400 to-fuchsia-500" />
                  <span className="font-semibold text-white">Completion</span>
                </div>
                <span className="text-xs text-white/55">Weekly goal</span>
              </div>
              <RadialProgress />
            </div>
          </div>

          {/* App widgets row */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {apps.map((app) => (
              <div
                key={app.title}
                className="glass flex flex-col gap-3 rounded-3xl p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <app.icon className="h-4 w-4 text-white" />
                    <span className="font-semibold text-white">{app.title}</span>
                  </div>
                  <span
                    className={`h-2 w-2 rounded-full ${app.accent}`}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  {app.rows.map((row, idx) => (
                    <div
                      key={idx}
                      className="glass-subtle flex flex-col gap-0.5 rounded-xl p-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium text-white">
                          {row.line1}
                        </span>
                        <span className="text-[10px] text-white/45">
                          {row.meta}
                        </span>
                      </div>
                      <span className="text-[11px] text-white/55">
                        {row.line2}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
