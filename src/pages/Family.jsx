import { useState, useEffect, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { createFamilyInvite, getFamily, joinFamily } from '../api'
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
  const [copyState, setCopyState] = useState(null) // null | 'copied' | 'failed'
  const [joinOpen, setJoinOpen] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState(null)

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

  useEffect(() => {
    if (!joinOpen || joining) return
    const onKeyDown = (e) => { if (e.key === 'Escape') setJoinOpen(false) }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [joinOpen, joining])

  const handleInvite = async () => {
    setInviting(true)
    setInviteError(null)
    try {
      setInvite(await createFamilyInvite())
      setCopyState(null)
    } catch (err) {
      setInviteError(err.message === 'HTTP 503'
        ? t('family.inviteUnavailable')
        : t('family.inviteError', { message: err.message }))
    } finally {
      setInviting(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(invite.code)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  const openJoin = () => {
    setJoinCode('')
    setJoinError(null)
    setJoinOpen(true)
  }

  const handleJoin = async (e) => {
    e.preventDefault()
    if (joining || !joinCode.trim()) return
    setJoining(true)
    setJoinError(null)
    try {
      await joinFamily(joinCode.trim())
      // Layout's user and family-scoped settings change too, so reload it all.
      window.location.reload()
    } catch (err) {
      setJoinError(
        err.message === 'HTTP 404' ? t('family.joinInvalid')
          : err.message === 'HTTP 409' ? t('family.joinAlready')
            : err.message === 'HTTP 503' ? t('family.joinUnavailable')
              : t('family.joinError', { message: err.message }),
      )
      setJoining(false)
    }
  }

  const members = family?.members ?? []

  return (
    <>
      <h1>{t('family.title')}</h1>
      {family && (
        <div className="family-header">
          {family.familyName && <p className="family-subtitle">{family.familyName}</p>}
          <button type="button" className="shopping-clear" onClick={openJoin}>
            <i className="bi-people" /> {t('family.join')}
          </button>
        </div>
      )}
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
            <div className="invite-code">
              <span className="invite-code-text">{invite.code}</span>
              <button
                type="button"
                className="invite-copy"
                aria-label={t(copyState === 'copied' ? 'family.copied' : 'family.copy')}
                title={t(copyState === 'copied' ? 'family.copied' : 'family.copy')}
                onClick={handleCopy}
              >
                <i className={copyState === 'copied' ? 'bi-check-lg' : 'bi-copy'} />
              </button>
            </div>
            {copyState === 'failed' && (
              <p className="menu-status menu-error" role="alert">{t('family.copyFailed')}</p>
            )}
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
      {joinOpen && (
        <div
          className="modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget && !joining) setJoinOpen(false) }}
        >
          <form
            className="modal-box"
            role="dialog"
            aria-modal="true"
            aria-label={t('family.joinTitle')}
            onSubmit={handleJoin}
          >
            <h2>{t('family.joinTitle')}</h2>
            <p>{t('family.joinWarning')}</p>
            <div className="ingredient-form">
              <div className="add-dish-field">
                <label className="add-dish-label" htmlFor="join-code">{t('family.joinCode')}</label>
                <input
                  id="join-code"
                  className="add-dish-input"
                  type="text"
                  value={joinCode}
                  autoFocus
                  autoComplete="off"
                  autoCapitalize="characters"
                  onChange={(e) => setJoinCode(e.target.value)}
                />
              </div>
              {joinError && <p className="menu-status menu-error" role="alert">{joinError}</p>}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="modal-cancel"
                disabled={joining}
                onClick={() => setJoinOpen(false)}
              >
                {t('family.joinCancel')}
              </button>
              <button
                type="submit"
                className="modal-confirm"
                disabled={joining || !joinCode.trim()}
              >
                {t(joining ? 'family.joining' : 'family.joinSubmit')}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
