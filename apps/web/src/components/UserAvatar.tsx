import React, { useState, useEffect } from 'react';
import { UserDto, getDefaultPresetAvatar } from '@recipe-finder/contracts';

interface UserAvatarProps {
  user: Pick<UserDto, 'id' | 'displayName' | 'email' | 'avatarUrl'>;
  size?: 'sm' | 'lg';
}

export const UserAvatar: React.FC<UserAvatarProps> = ({ user, size = 'sm' }) => {
  const src = user.avatarUrl || getDefaultPresetAvatar(user.email || user.id || user.displayName);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const sizeClass =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl text-xl shadow-md'
      : 'w-8 h-8 rounded-full text-xs';

  if (imgFailed) {
    return (
      <div
        className={`${sizeClass} bg-sage-700 text-white font-bold flex items-center justify-center shrink-0 select-none`}
      >
        {user.displayName.charAt(0).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={user.displayName}
      onError={() => setImgFailed(true)}
      className={`${sizeClass} object-cover bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shrink-0`}
      loading="lazy"
    />
  );
};
