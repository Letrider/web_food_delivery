"use client";

import React, { useState } from 'react';
import Header from "@/components/UI/Header/Header";
import Image from "next/image";
import s from './Second.module.scss';
import Button from "@/components/UI/Button/Button";
import { DishTab } from "@/components/UI/DishTab/DishTab";
import { DishItem } from "@/components/UI/DishItem/DishItem";
import { BurgerIcon } from "@/components/UI/Icons/BurgerIcon/BurgerIcon";
import { PizzaIcon } from "@/components/UI/Icons/PizzaIcon/PizzaIcon";
import { SandwichIcon } from "@/components/UI/Icons/SandwichIcon/SandwichIcon";
import { AsianIcon } from "@/components/UI/Icons/AsianIcon/AsianIcon";
import { SetIcon } from "@/components/UI/Icons/SetIcon/SetIcon";
import burger_01 from '@/assets/dishes/burger_1.png';
import burger_02 from '@/assets/dishes/burger_2.png';
import burger_03 from '@/assets/dishes/burger_3.png';
import burger_04 from '@/assets/dishes/burger_4.png';
import burger_05 from '@/assets/dishes/burger_5.png';
import { motion } from "framer-motion";

const tabs = [
	{ id: 'burger', Icon: BurgerIcon, title: 'Burger' },
	{ id: 'pizza', Icon: PizzaIcon, title: 'Pizza' },
	{ id: 'sandwich', Icon: SandwichIcon, title: 'Sandwich' },
	{ id: 'asian', Icon: AsianIcon, title: 'Asian Food' },
	{ id: 'set', Icon: SetIcon, title: 'Set Menu' },
];

const dishes = [
	{ id: 'burger_01', Icon: burger_01, title: 'Cheeseburger With Salad', price: '$18.00' },
	{ id: 'burger_02', Icon: burger_02, title: 'Beef Burger', price: '$15.00' },
	{ id: 'burger_03', Icon: burger_03, title: 'Royel Cheeseburger', price: '$16.00' },
	{ id: 'burger_04', Icon: burger_04, title: 'Black Gambugrer', price: '$14.00' },
	{ id: 'burger_05', Icon: burger_05, title: 'Chicken Burger', price: '$15.00' },
];

const Second = () => {
	const [activeTab, setActiveTab] = useState(tabs[0].id);
	const [activeDish, setActiveDish] = useState(dishes[0].id);

	return (
		<section className={s['section']}>
			<motion.h1
				className={s['headerText']}
				initial={{ opacity: 0, y: -150 }}
				whileInView={{ opacity: 1, y: 0 }}
				transition={{ duration: 2 }}
				viewport={{ once: true }}
			>
				Our popular <span>Category</span>
			</motion.h1>

			<div className={s['tabs']}>
				{tabs.map((tab) => (
					<DishTab
						key={tab.id}
						isActive={activeTab === tab.id}
						onClick={() => setActiveTab(tab.id)}
						{...tab}
					/>
				))}
			</div>

			<div className={s['dishes']}>
				{dishes.map((dish) => (
					<DishItem
						key={dish.id}
						isActive={activeDish === dish.id}
						onClick={() => setActiveDish(dish.id)}
						{...dish}
					/>
				))}
			</div>

			<div className={s['swipes']}>
				<svg style={{ cursor: 'pointer' }} xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34" fill="none">
					<g clip-path="url(#clip0_1786_7401)">
						<path d="M7.43094e-07 17C3.33327e-07 7.62563 7.62563 -3.33327e-07 17 -7.43094e-07C26.3744 -1.15286e-06 34 7.62563 34 17C34 26.3744 26.373 34 17 34C7.62696 34 1.15286e-06 26.3744 7.43094e-07 17ZM31.3664 17C31.3664 9.07939 24.9219 2.6336 17 2.6336C9.07807 2.63361 2.63361 9.07939 2.63361 17C2.63361 24.9219 9.07807 31.3664 17 31.3664C24.9219 31.3664 31.3664 24.9206 31.3664 17Z" fill="#D1D2DC" />
						<path d="M18.8188 24.5196L12.2348 17.9355C11.7238 17.4219 11.7238 16.5924 12.2348 16.0788L18.8188 9.49474C19.3113 9.07207 20.0395 9.07207 20.532 9.49474C21.0837 9.96749 21.1482 10.7997 20.6755 11.3515L15.0264 17.0006L20.6755 22.6628C21.1865 23.1764 21.1865 24.006 20.6755 24.5196C20.1619 25.0305 19.3323 25.0305 18.8188 24.5196Z" fill="#D1D2DC" />
					</g>
					<defs>
						<clipPath id="clip0_1786_7401">
							<rect width="34" height="34" fill="white" transform="matrix(4.37114e-08 1 1 -4.37114e-08 0 0)" />
						</clipPath>
					</defs>
				</svg>

				<svg xmlns="http://www.w3.org/2000/svg" width="90" height="14" viewBox="0 0 90 14" fill="none">
					<circle cx="32.0186" cy="6.9991" r="6.05769" fill="#FF7A50" />
					<circle opacity="0.2" cx="6.05769" cy="6.9991" r="6.05769" fill="#363853" />
					<circle opacity="0.2" cx="57.9796" cy="6.9991" r="6.05769" fill="#363853" />
					<circle opacity="0.2" cx="83.9405" cy="6.9991" r="6.05769" fill="#363853" />
				</svg>

				<svg style={{ cursor: 'pointer' }} xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34" fill="none">
					<g clip-path="url(#clip0_1786_7397)">
						<path d="M34 17C34 7.62563 26.3744 -3.33327e-07 17 -7.43094e-07C7.62563 -1.15286e-06 -3.33327e-07 7.62563 -7.43094e-07 17C-1.15286e-06 26.3744 7.62696 34 17 34C26.373 34 34 26.3744 34 17ZM2.6336 17C2.6336 9.07939 9.07807 2.6336 17 2.6336C24.9219 2.63361 31.3664 9.07939 31.3664 17C31.3664 24.9219 24.9219 31.3664 17 31.3664C9.07807 31.3664 2.6336 24.9206 2.6336 17Z" fill="#FF7A50" />
						<path d="M15.1812 24.5196L21.7652 17.9355C22.2762 17.4219 22.2762 16.5924 21.7652 16.0788L15.1812 9.49474C14.6887 9.07207 13.9605 9.07207 13.468 9.49474C12.9163 9.96749 12.8518 10.7997 13.3245 11.3515L18.9736 17.0006L13.3245 22.6628C12.8135 23.1764 12.8135 24.006 13.3245 24.5196C13.8381 25.0305 14.6677 25.0305 15.1812 24.5196Z" fill="#FF7A50" />
					</g>
					<defs>
						<clipPath id="clip0_1786_7397">
							<rect width="34" height="34" fill="white" transform="translate(34) rotate(90)" />
						</clipPath>
					</defs>
				</svg>
			</div>
		</section>
	);
};

export default Second;
