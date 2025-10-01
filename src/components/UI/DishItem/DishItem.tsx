import React from 'react';
import s from './DishItem.module.scss';
import Image, { StaticImageData } from "next/image";
import Button from "../Button/Button";

interface IDishItemProps {
	id: string,
	Icon: StaticImageData,
	title: string,
	price: string,
	onClick?: () => void;
	isActive?: boolean;
}

export const DishItem = ({ Icon, id, price, title, isActive, onClick }: IDishItemProps) => {

	return (
		<div className={`${s['item']} ${isActive ? s['active'] : ''}`} onClick={onClick}>
			<Image className={s['img']} src={Icon} alt={title} />
			<h1>{title}</h1>
			<p>{price}</p>
			<Button className={s['button']}>Add to Cart</Button>
		</div>
	);
};
