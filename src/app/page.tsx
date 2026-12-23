import { AuthPanel } from "./auth-panel";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 py-4 font-mono">
      <AuthPanel />
    </main>
  );
}
