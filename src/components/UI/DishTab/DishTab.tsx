import Image, { StaticImageData } from "next/image";
import s from './DishTab.module.scss';

interface IDishTabProps {
	id: string;
	Icon: any;
	title: string;
	isActive?: boolean;
	onClick: () => void;
}

export const DishTab = ({ Icon, id, title, isActive, onClick }: IDishTabProps) => {

	return (
		<div onClick={onClick} className={`${s['tab']} ${isActive ? s['active'] : ''}`}>
			<Icon className={isActive ? s['activeIcon'] : ''} />
			<span>{title}</span>
		</div>
	);
};
