'use client'

import { C2Avatar, C2Card, C2Coins, fmtAgo, useC2 } from '@/components/clan2/C2Common'
import { meOf, monthDepositOf, nudge, useDemoState } from '@/lib/clan2/demoStore'
import type { ClanRole } from '@/lib/clan2/types'
import { tn } from '@/lib/i18n/runtime'

// «Участники»: who is in the clan, how active, and the tool to call a member to the water.
// Handing leadership over and disbanding are in the FAQ and the real clan screen, not here.

const ROLE_KEY: Record<ClanRole, 'roleLeader' | 'roleCo' | 'roleElder' | 'roleMember'> = { leader: 'roleLeader', co_leader: 'roleCo', elder: 'roleElder', member: 'roleMember' }
// Older than this, the list says only «больше недели назад».
const WEEK_MIN = 7 * 24 * 60

export function MembersTab() {
  const s = useDemoState()
  const { act, say } = useC2()
  const me = meOf(s)
  const canNudge = !!me && me.role !== 'member'
  const order = { leader: 0, co_leader: 1, elder: 2, member: 3 } as const
  const list = [...s.members].sort((a, b) => order[a.role] - order[b.role] || b.weekMeters - a.weekMeters)

  return (
    <div className="c2-stack">
      <C2Card title={tn('clan2.members.title')} hint={canNudge ? tn('clan2.members.nudgeHint') : undefined} tour="members-list">
        <ul className="c2-members">
          {list.map((m) => {
            return (
              <li key={m.id}>
                <span className="c2-avatar-wrap">
                  <C2Avatar member={m} size={38} />
                  {m.online && <i className="c2-online" title={tn('clan2.members.online')} />}
                </span>
                <div className="c2-member-main">
                  <div className="c2-member-top">
                    <span className="c2-name">
                      {m.name}
                      {m.id === s.myId && <em className="c2-you">{tn('clan2.treasury.you')}</em>}
                    </span>
                    <span className={`c2-role ${m.role}`}>{tn(`clan2.members.${ROLE_KEY[m.role]}`)}</span>
                  </div>
                  {m.lastCatchMin !== null && (
                    <div className="c2-muted small">
                      {m.lastCatchMin >= WEEK_MIN ? tn('clan2.members.lastCatchOld') : tn('clan2.members.lastCatch', { t: fmtAgo(m.lastCatchMin * 60_000) })}
                    </div>
                  )}
                </div>
                {/* The sandbox's members list carries the month's treasury column too (the live app adds it to its own list). */}
                {!s.live && (
                  <span className="c2-member-month">
                    <C2Coins n={monthDepositOf(s, m.id)} />
                    <small>{tn('clan2.members.monthShort')}</small>
                  </span>
                )}
                {canNudge && m.id !== s.myId && !m.online && (
                  <button className="c2-link" onClick={() => act(nudge(m.id), undefined) && say(tn('clan2.ok.nudged', { name: m.name }))}>
                    {tn('clan2.members.nudge')}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </C2Card>

    </div>
  )
}
