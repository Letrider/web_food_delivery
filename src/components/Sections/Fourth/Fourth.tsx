import React from 'react';
import s from './Fourth.module.scss';
import { Restaurant } from "@/components/UI/Restaurant/Restaurant";
import r1 from '@/assets/restaurants/1.jpg';
import r2 from '@/assets/restaurants/2.jpg';
import r3 from '@/assets/restaurants/3.jpg';
import r4 from '@/assets/restaurants/4.jpg';
import r5 from '@/assets/restaurants/5.jpg';
import r6 from '@/assets/restaurants/6.jpg';

const restaurants = [
	{ id: 'restaurant_01', icon: r1, name: 'Blaze Pizza', time: '11.00 AM - 10.00 PM' },
	{ id: 'restaurant_02', icon: r2, name: 'Pizza Ranch', time: '09.00 AM - 10.00 PM' },
	{ id: 'restaurant_03', icon: r3, name: 'Dion’s Pizza Hut', time: '10.00 AM - 12.00 PM' },
	{ id: 'restaurant_04', icon: r4, name: 'Royel Burger', time: '11.00 AM - 10.00 PM' },
	{ id: 'restaurant_05', icon: r5, name: 'KFC Restaurant', time: '11.00 AM - 10.00 PM' },
	{ id: 'restaurant_06', icon: r6, name: 'Pizza Hut', time: '11.00 AM - 10.00 PM' },
];

export const Fourth = () => {
	return (
		<section className={s['section']}>
			<h1>Top Food <span>Restaurant</span></h1>

			<div className={s['restaurants']}>
				{restaurants.map((restaurant) => <Restaurant key={restaurant.id} {...restaurant} />)}
			</div>
		</section>
	);
};
