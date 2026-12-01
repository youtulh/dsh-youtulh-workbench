// 文案库：生成后点「用这个」来到待定，只有采用 / 不采用。
import React from 'react'
import { decideLibraryDraft, fetchLibrary, setDesk, toast, useDesk } from './desk.js'
import { t, useLang } from './i18n.js'
import { Icon } from './ui.jsx'

export function LibraryView() {
  useLang()
  const [data, setData] = React.useState({ pending: [], pendingCount: 0, templateCount: 0 })
  const [open, setOpen] = React.useState('')
  const [busy, setBusy] = React.useState('')
  const load = React.useCallback(() => fetchLibrary().then(setData).catch(err => toast(err.message, { error: true })), [])
  React.useEffect(() => { load() }, [load])

  const decide = async (id, decision) => {
    setBusy(id)
    try {
      const next = await decideLibraryDraft(id, decision)
      setData(next)
      toast(decision === 'adopt' ? t('采用，已放进模板库') : t('知道了，不采用'))
      setOpen('')
    } catch (err) { toast(err.message, { error: true }) }
    setBusy('')
  }

  return (
    <div className="md-page md-library">
      <header className="md-page-head">
        <div>
          <h1>{t('文案库')}</h1>
          <p className="md-page-sub">{t('这里放你点过「用这个」的文案。采用就进模板库，不采用就不管。')}</p>
        </div>
        <button type="button" className="md-inline-link" onClick={() => setDesk({ view: 'home', focusId: null })}>{t('回首页')}</button>
      </header>

      <div className="md-library-stats">
        <span><b>{data.pendingCount ?? 0}</b>{t('条待定')}</span>
        <span><b>{data.templateCount ?? 0}</b>{t('份模板')}</span>
      </div>

      <section className="md-library-list">
        {(data.pending ?? []).map(row => (
          <article key={row.id} className={`md-library-item ${open === row.id ? 'is-open' : ''}`}>
            <button type="button" className="md-library-head" onClick={() => setOpen(prev => prev === row.id ? '' : row.id)} aria-expanded={open === row.id}>
              <span>
                <b>{row.title}</b>
                <small>{row.coverText || row.topic || t('没有封面文字')}</small>
              </span>
              <span className="md-library-tags">{(row.tags ?? []).map(tag => <em key={tag}>#{tag}</em>)}</span>
              <span className="md-library-chevron">{open === row.id ? '−' : '+'}</span>
            </button>
            {open === row.id ? (
              <div className="md-library-body">
                {row.coverText ? <p className="md-library-cover">{row.coverText}</p> : null}
                <div className="md-library-script">{String(row.script ?? '').split('\n').map((line, i) => <p key={i}>{line || '\u00a0'}</p>)}</div>
                <div className="md-library-actions">
                  <button type="button" className="md-pill is-primary" onClick={() => decide(row.id, 'adopt')} disabled={busy === row.id}>{t('采用')}</button>
                  <button type="button" className="md-pill" onClick={() => decide(row.id, 'reject')} disabled={busy === row.id}>{t('不采用')}</button>
                </div>
              </div>
            ) : null}
          </article>
        ))}
        {!(data.pending ?? []).length ? <p className="md-muted md-library-empty">{t('还没有待定文案。回首页生成一条，点「用这个」。')}</p> : null}
      </section>
    </div>
  )
}
