import type { RosterId } from '../data/roster'
import { Visual } from './visuals'

export function ProfileAvatar({ id }: { id: RosterId }) {
  return <span className="avatar-emblem" data-avatar={id} aria-hidden="true">
    <Visual id={id + '_profile_sd'} kind="profile-avatar" />
  </span>
}
