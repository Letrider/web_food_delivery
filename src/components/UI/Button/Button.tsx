import React from 'react';
import s from './Button.module.scss';

interface IButtonProps {
	isActive?: boolean;
	className?: string;
	onClick?: () => void;
	children: React.ReactNode;
}

const Button = ({ isActive, className, children, onClick, ...props }: IButtonProps) => {
	return (
		<button className={`${s['button']} ${isActive ? s['active'] : ''} ${className}`} onClick={onClick} {...props}>{children}</button>
	);
};

export default Button;