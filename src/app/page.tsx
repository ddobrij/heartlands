import { AuthPanel } from "./auth-panel";
import { LangSwitch } from "./lang-switch";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 py-4 font-mono">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-bold tracking-wide text-amber-400">HEARTLANDS</h1>
        <LangSwitch />
      </div>
      <AuthPanel />
    </main>
  );
}
