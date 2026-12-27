import { useState, useEffect, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { createFamilyInvite, getFamily } from '../api'
import { UserContext } from '../UserContext'

export default function Family() {
  const { t, i18n } = useTranslation()
  const { user } = useContext(UserContext)
  const [family, setFamily] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [invite, setInvite] = useState(null)
  const [inviting, setInviting] = useState(false)
  const [inviteError, setInviteError] = useState(null)

  useEffect(() => {
    let active = true
    getFamily()
      .then((data) => { if (active) setFamily(data) })
      .catch((err) => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!invite) return
    const onKeyDown = (e) => { if (e.key === 'Escape') setInvite(null) }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [invite])

  const handleInvite = async () => {
    setInviting(true)
    setInviteError(null)
    try {
      setInvite(await createFamilyInvite())
    } catch (err) {
      setInviteError(err.message === 'HTTP 503'
        ? t('family.inviteUnavailable')
        : t('family.inviteError', { message: err.message }))
    } finally {
      setInviting(false)
    }
  }

  const members = family?.members ?? []

  return (
    <>
      <h1>{t('family.title')}</h1>
      {family?.familyName && <p className="family-subtitle">{family.familyName}</p>}
      {loading && <p className="menu-status">{t('family.loading')}</p>}
      {error && <p className="menu-status menu-error">{t('family.error', { message: error })}</p>}
      {!loading && !error && members.length === 0 && (
        <p className="menu-status">{t('family.empty')}</p>
      )}
      {!loading && !error && (
        <div className="family-grid">
          {members.map((member) => (
            <div className="family-card" key={member.id}>
              <div className="family-avatar">{member.username.charAt(0).toUpperCase()}</div>
              <span className="family-name">{member.username}</span>
              {user && member.id === user.id && <span className="family-you">{t('family.you')}</span>}
            </div>
          ))}
          {/* Disabled in flight: every request issues another live code. */}
          <button
            type="button"
            className="family-card family-add-card"
            disabled={inviting}
            onClick={handleInvite}
          >
            <span className="family-avatar family-add-avatar">
              {inviting ? <span className="spinner" /> : <i className="bi-plus-lg" />}
            </span>
            <span className="family-name">{t('family.addMember')}</span>
          </button>
        </div>
      )}
      {inviteError && <p className="menu-status menu-error" role="alert">{inviteError}</p>}
      {invite && (
        <div
          className="modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setInvite(null) }}
        >
          <div className="modal-box" role="dialog" aria-modal="true" aria-label={t('family.inviteTitle')}>
            <h2>{t('family.inviteTitle')}</h2>
            <p>{t('family.inviteHint')}</p>
            <div className="invite-code">{invite.code}</div>
            <p>
              {t('family.inviteExpires', {
                time: new Date(invite.expiresAt).toLocaleString(i18n.language, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }),
              })}
            </p>
            <div className="modal-actions">
              <button type="button" className="modal-confirm" autoFocus onClick={() => setInvite(null)}>
                {t('family.inviteClose')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
