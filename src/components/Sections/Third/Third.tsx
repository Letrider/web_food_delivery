import React from 'react';
import s from './Third.module.scss';
import deliveryMan from '@/assets/deliveryman.png';
import Image from "next/image";
import resturent from '@/assets/resturent.png';
import Button from "@/components/UI/Button/Button";

export const Third = () => {
	return (
		<section className={s['section']}>
			<Image className={s['img']} src={deliveryMan} alt="" />
			<div className={s['textContainer']}>
				<div className={s['text']}>
					<h1><span>Stay</span> At Home, We Will <br /> Provide <span>Good Food</span></h1>

					<p>We provide tasty food and superfast delivery at your home.  Let’s use our services right now and get discounts of up to 50%.</p>

					<Image className={s['resturent']} src={resturent} alt="test" />

					<Button className={s['button']}>
						See more
					</Button>
				</div>
			</div>
		</section>
	);
};
