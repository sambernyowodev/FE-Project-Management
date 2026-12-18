import { Link } from 'react-router-dom';
import { Mail, Lock, Loader2, LogIn } from 'lucide-react';
import { useLogin } from '../../modules/auth/hooks/useAuth';

export function LoginPage() {
  const {
    email, setEmail,
    password, setPassword,
    error,
    isPending,
    handleSubmit
  } = useLogin();

  return (
    <div className="w-full">
      <div className="text-center mb-6 border-b border-outline-variant pb-5">
        <h1 className="text-2xl font-bold text-on-background tracking-tight">Welcome Back</h1>
        <p className="text-xs text-secondary mt-1">Sign in to your account to continue</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs font-semibold bg-error-container/50 text-error rounded-lg border border-error/20 flex items-center">
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Mail className="h-4 w-4 text-secondary" />
            </div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="block w-full pl-9 pr-3 py-2 text-xs border border-outline-variant rounded-lg bg-surface text-on-background placeholder:text-secondary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              placeholder="you@example.com"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">
            Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Lock className="h-4 w-4 text-secondary" />
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="block w-full pl-9 pr-3 py-2 text-xs border border-outline-variant rounded-lg bg-surface text-on-background placeholder:text-secondary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              placeholder="••••••••"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg shadow-sm text-xs font-bold text-on-primary bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer mt-2"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-outline-variant text-center text-xs">
        <span className="text-secondary">Don&apos;t have an account? </span>
        <Link to="/register" className="font-bold text-primary hover:underline transition-colors">
          Register now
        </Link>
      </div>
    </div>
  );
}
