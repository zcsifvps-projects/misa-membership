import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

type MemberLike = Pick<User, 'firstName' | 'lastName' | 'email' | 'avatar'> &
  Partial<Pick<User, 'membershipStatus' | 'membershipTier' | 'membershipCategory' | 'registrationStatus' | 'isAssociate'>>;

const cap = (value?: string | null) => {
  const v = (value || '').trim();
  return v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase() : '';
};

export const initialsOf = (firstName?: string | null, lastName?: string | null) =>
  `${(firstName || '').trim().charAt(0)}${(lastName || '').trim().charAt(0)}`.toUpperCase() || '?';

/** Same avatar everywhere: photo when there is one, initials otherwise. */
export const PersonAvatar = ({ firstName, lastName, src, className }: {
  firstName?: string | null; lastName?: string | null; src?: string | null; className?: string;
}) => (
  <Avatar className={cn('h-10 w-10', className)}>
    {src ? <AvatarImage src={src} alt="" /> : null}
    <AvatarFallback className="bg-misa-info-tint text-sm font-semibold text-misa-blue">
      {initialsOf(firstName, lastName)}
    </AvatarFallback>
  </Avatar>
);

/**
 * Membership status, always with a text label.
 * Active = small green dot + word. Pending = amber pill. Suspended / expired = red pill. Inactive = muted pill.
 * An approved member who has not paid yet is shown as an information pill instead of plain "Pending".
 */
export const MemberStatus = ({ member }: { member: Pick<MemberLike, 'membershipStatus' | 'registrationStatus'> }) => {
  const status = (member.membershipStatus || '').trim().toLowerCase();
  const pill = 'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium leading-4';
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-misa-ink">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-misa-success" />Active
      </span>
    );
  }
  if (status === 'pending' && member.registrationStatus === 'approved') {
    return <span className={cn(pill, 'bg-misa-info-tint text-misa-blue')}>Approved · Unpaid</span>;
  }
  if (status === 'pending') return <span className={cn(pill, 'bg-misa-pending-tint text-misa-pending-text')}>Pending</span>;
  if (status === 'suspended') return <span className={cn(pill, 'bg-misa-danger-tint text-misa-danger')}>Suspended</span>;
  if (status === 'expired') return <span className={cn(pill, 'bg-misa-danger-tint text-misa-danger')}>Expired</span>;
  if (status === 'inactive') return <span className={cn(pill, 'bg-slate-100 text-misa-muted')}>Inactive</span>;
  return <span className={cn(pill, 'bg-slate-100 text-misa-muted')}>{cap(status) || 'Unknown'}</span>;
};

/**
 * "Individual · Bronze": type and tier as plain secondary text, each shown once.
 * Nothing is invented: a missing type or tier is left out, and the administrator marker is never shown as a tier.
 */
export const membershipMeta = (member: Pick<MemberLike, 'membershipCategory' | 'membershipTier' | 'isAssociate'>) => {
  const category = cap(member.membershipCategory);
  const rawTier = (member.membershipTier || '').trim().toLowerCase();
  const tier = rawTier === 'admin' ? '' : cap(rawTier);
  const parts = [category, tier && tier !== category ? tier : ''].filter(Boolean);
  if (member.isAssociate) parts.push('Associate');
  return parts.join(' · ');
};

/**
 * Avatar on the left; name, email and one compact metadata line share the same starting edge.
 * Long emails wrap inside the text column, so nothing ever slides underneath the avatar.
 */
export const MemberIdentity = ({ member, className }: { member: MemberLike; className?: string }) => {
  const meta = membershipMeta(member);
  return (
    <div className={cn('flex min-w-0 items-start gap-3', className)}>
      <PersonAvatar firstName={member.firstName} lastName={member.lastName} src={member.avatar} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="break-words font-semibold leading-5 text-misa-ink [overflow-wrap:anywhere]">
          {member.firstName} {member.lastName}
        </p>
        <p className="break-words text-sm text-misa-muted [overflow-wrap:anywhere]">{member.email}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-misa-muted">
          {member.membershipStatus !== undefined && <MemberStatus member={member} />}
          {meta && (
            <>
              {member.membershipStatus !== undefined && <span aria-hidden="true">·</span>}
              <span>{meta}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
