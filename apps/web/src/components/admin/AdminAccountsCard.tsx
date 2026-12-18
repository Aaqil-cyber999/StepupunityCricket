import { useState, type FormEvent } from "react"
import { KeyRound, Loader2, Shield, UserPlus, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  AdminAlert,
  AdminField,
  AdminSelect,
} from "@/components/admin/AdminUI"
import { apiFetch } from "@/lib/api"
import { errorMessage, formatDate, useAdminQuery } from "@/lib/adminApi"
import { useAdminAuth, type AdminRole } from "@/lib/adminAuth"

interface AdminAccountRow {
  id: string
  email: string
  name: string
  role: AdminRole
  isActive: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
  createdAt: string
}

interface AdminUsersResponse {
  users: AdminAccountRow[]
  canManage: boolean
}

export function AdminAccountsCard() {
  const { user: currentUser } = useAdminAuth()
  const { data, error, loading, reload } = useAdminQuery<AdminUsersResponse>("/admin/users")

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState<AdminRole>("ADMIN")
  const [creating, setCreating] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [resetId, setResetId] = useState<string | null>(null)
  const [resetPassword, setResetPassword] = useState("")

  const canManage = data?.canManage ?? false

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setActionError(null)
    setActionNotice(null)
    setCreating(true)
    try {
      await apiFetch("/admin/users", {
        method: "POST",
        body: {
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          mustChangePassword: true,
        },
      })
      setName("")
      setEmail("")
      setPassword("")
      setRole("ADMIN")
      setActionNotice("Admin account added. They can sign in right away on their own device.")
      reload()
    } catch (caught) {
      setActionError(errorMessage(caught))
    } finally {
      setCreating(false)
    }
  }

  const updateAccount = async (
    target: AdminAccountRow,
    patch: { role?: AdminRole; isActive?: boolean },
  ) => {
    setActionError(null)
    setActionNotice(null)
    setBusyId(target.id)
    try {
      await apiFetch(`/admin/users/${target.id}`, {
        method: "PATCH",
        body: patch,
      })
      setActionNotice(`Updated ${target.name}.`)
      reload()
    } catch (caught) {
      setActionError(errorMessage(caught))
    } finally {
      setBusyId(null)
    }
  }

  const handleResetPassword = async (target: AdminAccountRow) => {
    if (!resetPassword) return
    setActionError(null)
    setActionNotice(null)
    setBusyId(target.id)
    try {
      await apiFetch(`/admin/users/${target.id}/reset-password`, {
        method: "POST",
        body: { password: resetPassword, mustChangePassword: true },
      })
      setResetId(null)
      setResetPassword("")
      setActionNotice(`Temporary password set for ${target.name}.`)
      reload()
    } catch (caught) {
      setActionError(errorMessage(caught))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Users className="h-4 w-4 text-primary" />
          Admin accounts
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Multiple admins can sign in and manage matches or scorecards simultaneously from different devices.
        </p>

        {error ? <AdminAlert>{error}</AdminAlert> : null}
        {actionError ? <AdminAlert>{actionError}</AdminAlert> : null}
        {actionNotice ? <AdminAlert tone="success">{actionNotice}</AdminAlert> : null}

        {canManage ? (
          <form
            className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-3"
            onSubmit={handleCreate}
            noValidate
          >
            <div className="flex items-center gap-2 text-sm font-medium">
              <UserPlus className="h-4 w-4 text-primary" />
              Add admin
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <AdminField label="Name" htmlFor="new-admin-name">
                <Input
                  id="new-admin-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Scorer name"
                  required
                />
              </AdminField>
              <AdminField label="E-mail" htmlFor="new-admin-email">
                <Input
                  id="new-admin-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="scorer@example.com"
                  required
                />
              </AdminField>
              <AdminField
                label="Temporary password"
                htmlFor="new-admin-password"
                hint="At least 10 characters"
              >
                <Input
                  id="new-admin-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </AdminField>
              <AdminField label="Role" htmlFor="new-admin-role">
                <AdminSelect
                  id="new-admin-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value as AdminRole)}
                >
                  <option value="ADMIN">Administrator (scoring &amp; teams)</option>
                  <option value="SUPER_ADMIN">Super admin (full control)</option>
                </AdminSelect>
              </AdminField>
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={creating || !name.trim() || !email.trim() || password.length < 10}
            >
              {creating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="mr-2 h-4 w-4" />
              )}
              Add admin account
            </Button>
          </form>
        ) : (
          <AdminAlert tone="warning">
            Only a super admin can add or manage other admin accounts.
          </AdminAlert>
        )}

        {loading && !data ? (
          <p className="text-sm text-muted-foreground">Loading admin accounts…</p>
        ) : (
          <div className="space-y-2">
            {(data?.users ?? []).map((account) => {
              const isSelf = account.id === currentUser?.id
              const isBusy = busyId === account.id
              const resetting = resetId === account.id

              return (
                <div
                  key={account.id}
                  className="rounded-lg border border-border/70 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{account.name}</span>
                        {isSelf ? (
                          <Badge variant="outline" className="text-[11px]">
                            You
                          </Badge>
                        ) : null}
                        <Badge variant={account.role === "SUPER_ADMIN" ? "default" : "secondary"}>
                          {account.role === "SUPER_ADMIN" ? "Super admin" : "Admin"}
                        </Badge>
                        {!account.isActive ? (
                          <Badge variant="destructive">Disabled</Badge>
                        ) : null}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {account.email}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        Last sign-in: {account.lastLoginAt ? formatDate(account.lastLoginAt, true) : "Never"}
                      </div>
                    </div>

                    {canManage ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!isSelf ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                void updateAccount(account, {
                                  role: account.role === "SUPER_ADMIN" ? "ADMIN" : "SUPER_ADMIN",
                                })
                              }
                            >
                              <Shield className="mr-1.5 h-3.5 w-3.5" />
                              {account.role === "SUPER_ADMIN" ? "Make admin" : "Make super"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                void updateAccount(account, { isActive: !account.isActive })
                              }
                            >
                              {account.isActive ? "Disable" : "Enable"}
                            </Button>
                          </>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => {
                            setResetId(resetting ? null : account.id)
                            setResetPassword("")
                          }}
                        >
                          <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                          Reset password
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {resetting ? (
                    <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-border/60 pt-3">
                      <div className="min-w-[200px] flex-1">
                        <AdminField
                          label="New temporary password"
                          htmlFor={`reset-${account.id}`}
                          hint="At least 10 characters"
                        >
                          <Input
                            id={`reset-${account.id}`}
                            type="password"
                            autoComplete="new-password"
                            value={resetPassword}
                            onChange={(event) => setResetPassword(event.target.value)}
                          />
                        </AdminField>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy || resetPassword.length < 10}
                        onClick={() => void handleResetPassword(account)}
                      >
                        {isBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                        Save password
                      </Button>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
