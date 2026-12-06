import React from 'react';
import { UserProfile } from '../types/domain';
import { useAppTheme } from '../theme/rnTheme';

const DEFAULT_USER_PHOTO = '/assets/aistudio/image_7523d8ca.png';

export function UserPhotoAvatar({
  user,
  size = 38,
}: {
  user?: Partial<UserProfile> | null;
  size?: number;
}) {
  const theme = useAppTheme();
  const src = user?.avatarUrl || DEFAULT_USER_PHOTO;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        border: `1.5px solid ${theme.accentBorder}`,
        backgroundColor: theme.accentSoft,
        flexShrink: 0,
      }}
    >
      <img
        src={src}
        alt={user?.name || 'User'}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
        }}
      />
    </div>
  );
}
