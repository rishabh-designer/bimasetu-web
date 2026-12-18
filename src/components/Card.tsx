import clsx from 'clsx';
import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/** The prototype's .card: white, 16px corners, a light border, no shadow. */
const Card: React.FC<CardProps> = ({ className, style, children, ...rest }) => {
  return (
    <div
      className={clsx(
        'mb-6 rounded-xl border border-solid border-neutral-200 bg-neutral-0 p-5',
        className || '',
      )}
      style={style}
      {...rest}
    >
      {children}
    </div>
  );
};

export default Card;
