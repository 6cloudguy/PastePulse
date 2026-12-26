import { Activity, FileText, History, Settings2, ShieldCheck, Thermometer } from 'lucide-react';

export type MainTab = 'scanner' | 'history' | 'setup' | 'report';

interface NavbarProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  connected: boolean;
  connecting: boolean;
  hasReport: boolean;
  historyCount: number;
}

export function Navbar({
  activeTab,
  onSelectTab,
  connected,
  connecting,
  hasReport,
  historyCount,
}: NavbarProps) {
  const tabs: Array<{ id: MainTab; label: string; icon: typeof Activity; count?: number }> = [
    { id: 'scanner', label: 'Scanner', icon: Activity },
    { id: 'history', label: 'History', icon: History, count: historyCount || undefined },
    { id: 'setup', label: 'Sensor Setup', icon: Settings2 },
  ];

  if (hasReport) {
    tabs.push({ id: 'report', label: 'Report', icon: FileText });
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#dadce0] bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-8">
          <button
            type="button"
            onClick={() => onSelectTab('scanner')}
            className="flex shrink-0 items-center gap-2.5 text-left transition hover:opacity-85"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1a73e8] text-white">
              <Thermometer className="h-4.5 w-4.5" />
            </div>
            <span className="whitespace-nowrap text-[17px] font-semibold tracking-tight text-[#202124]">
              PastePulse
            </span>
          </button>

          <nav className="hidden h-16 items-center gap-1 sm:flex">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`relative flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[13px] font-medium transition ${
                    active ? 'text-[#1a73e8]' : 'text-[#5f6368] hover:text-[#202124]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                        active ? 'bg-[#e8f0fe] text-[#1a73e8]' : 'bg-[#f1f3f4] text-[#5f6368]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                  {active && (
                    <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t-full bg-[#1a73e8]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${
              connected
                ? 'border-[#ceead6] bg-[#e6f4ea] text-[#137333]'
                : connecting
                  ? 'border-[#fde293] bg-[#fef7e0] text-[#b06000]'
                  : 'border-[#dadce0] bg-[#f1f3f4] text-[#5f6368]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected
                  ? 'bg-[#1e8e3e]'
                  : connecting
                    ? 'animate-pulse bg-[#e37400]'
                    : 'bg-[#80868b]'
              }`}
            />
            {connected ? 'Agent connected' : connecting ? 'Connecting…' : 'Offline'}
          </span>

          <span className="hidden items-center gap-1 whitespace-nowrap rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-xs font-medium text-[#5f6368] md:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-[#1a73e8]" />
            Local only
          </span>
        </div>
      </div>

      {/* Mobile navigation */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-[#e8eaed] bg-white px-3 py-1.5 sm:hidden">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                active ? 'bg-[#e8f0fe] text-[#1a73e8]' : 'text-[#5f6368]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
