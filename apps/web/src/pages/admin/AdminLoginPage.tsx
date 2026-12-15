import { useState, type FormEvent } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react"
import { BrandLogoMark } from "@/components/brand/BrandLogo"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ThemeToggle } from "@/components/layout/ThemeToggle"
import { useAdminAuth } from "@/lib/adminAuth"
import { ApiError } from "@/lib/api"

function getRedirect(state: unknown) {
  const from = (state as { from?: unknown } | null)?.from
  if (
    typeof from === "string" &&
    from.startsWith("/admin") &&
    !from.startsWith("/admin/login")
  ) {
    return from
  }
  return "/admin/dashboard"
}

export function AdminLoginPage() {
  const { login, sessionError } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string
    password?: string
  }>({})
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    const trimmedEmail = email.trim()
    const nextErrors: { email?: string; password?: string } = {}

    if (!trimmedEmail) {
      nextErrors.email = "Email is required."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address."
    }
    if (!password) {
      nextErrors.password = "Password is required."
    }

    setFieldErrors(nextErrors)
    if (nextErrors.email || nextErrors.password) return

    setSubmitting(true)

    try {
      await login(trimmedEmail, password)
      navigate(getRedirect(location.state), { replace: true })
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.code === "INVALID_EMAIL" || caught.code === "ACCOUNT_DISABLED") {
          setFieldErrors({ email: caught.message })
        } else if (caught.code === "INVALID_PASSWORD") {
          setFieldErrors({ password: caught.message })
        } else {
          setError(caught.message)
        }
      } else {
        setError("Sign-in failed. Please try again.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-80 w-[42rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
      <header className="relative z-10 flex items-center justify-between px-4 py-5 sm:px-8">
        <Link
          to="/"
          className="pressable flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandLogoMark size="sm" />
          <span className="hidden min-w-0 flex-col sm:flex">
            <span className="text-sm font-semibold leading-tight">
              Step Up Unity <span className="text-primary">Sports</span>
            </span>
            <span className="text-[11px] leading-tight text-muted-foreground">
              Admin Portal
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" size="sm" asChild>
            <Link to="/" aria-label="Public website">
              <ArrowLeft className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Public website</span>
            </Link>
          </Button>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="mb-4 flex justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
                <LockKeyhole className="h-7 w-7 text-primary" />
              </div>
            </div>
            <div className="mb-3 flex items-center justify-center gap-2">
              <h1 className="text-2xl font-bold">Admin Portal</h1>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                Restricted
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Sign in with an administrator account to manage tournaments,
              teams, matches and scorecards.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Administrator sign in</CardTitle>
              <CardDescription>
                This area is separate from the public website. Public visitors
                cannot access these pages.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sessionError ? (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning-foreground"
                >
                  {sessionError}
                </div>
              ) : null}

              {error ? (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {error}
                </div>
              ) : null}

              <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                <div className="space-y-2">
                  <label htmlFor="admin-email" className="text-sm font-medium">
                    Email
                  </label>
                  <input
                    id="admin-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (fieldErrors.email) {
                        setFieldErrors((current) => ({ ...current, email: undefined }))
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "admin-email-error" : undefined}
                    placeholder="admin@stepupunity.com"
                    className={`flex h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                      fieldErrors.email ? "border-destructive" : "border-input"
                    }`}
                  />
                  {fieldErrors.email ? (
                    <p id="admin-email-error" role="alert" className="text-xs text-destructive">
                      {fieldErrors.email}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <label htmlFor="admin-password" className="text-sm font-medium">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        if (fieldErrors.password) {
                          setFieldErrors((current) => ({ ...current, password: undefined }))
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? "admin-password-error" : undefined}
                      placeholder="Enter your password"
                      className={`flex h-11 w-full rounded-lg border bg-background py-2 pl-3 pr-11 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                        fieldErrors.password ? "border-destructive" : "border-input"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <p id="admin-password-error" role="alert" className="text-xs text-destructive">
                      {fieldErrors.password}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Signing in…
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Sign in to Admin Portal
                    </>
                  )}
                </Button>
              </form>

              <p className="mt-4 flex items-start gap-2 rounded-lg bg-secondary/50 p-3 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                Admin pages require a valid administrator sign-in.
                Signing out returns you to the public website.
              </p>

              <div className="mt-4 text-center text-sm text-muted-foreground">
                <Link to="/" className="transition-colors hover:text-primary">
                  Return to public website
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      <footer className="relative z-10 px-4 py-6 text-center text-xs text-muted-foreground">
        Authorized personnel only.
      </footer>
    </div>
  )
}
