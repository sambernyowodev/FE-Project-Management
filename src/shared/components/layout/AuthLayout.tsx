import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="min-h-screen w-full bg-background flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-tertiary/10 blur-[120px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md bg-surface-container-lowest border border-outline-variant shadow-xl rounded-2xl p-8 transition-all duration-300">
        <div className="flex justify-center mb-6">
          <div className="w-28 h-18">
            <img src="/mii.png" alt="MII PM Logo" className="w-full h-full object-contain" />
          </div>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
