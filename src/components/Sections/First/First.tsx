import Header from "@/components/UI/Header/Header";
import Image from "next/image";
import React from 'react';
import orderGuy from '@/assets/orderGuy.png';
import s from './First.module.scss';
import Button from "@/components/UI/Button/Button";
import Link from "next/link";
import { motion } from "framer-motion";

const First = () => {
	return (
		<section className={s['section']}>
			<Header />
			<div className={s['textContainer']}>
				<motion.h1
					initial={{ opacity: 0, x: -200 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ duration: 0.8 }}
				>
					Super Fast <span>Food <br /> Delivery</span> Service
				</motion.h1>
				<motion.p
					initial={{ opacity: 0, x: -200 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ duration: 0.8, delay: 0.2 }}
				>We provide super fast-delivery service. Let’s use our
					<br />
					services right now and get discounts of up to 50%</motion.p>
				<motion.div
					className={s['buttonsContainer']}
					initial={{ opacity: 0, x: -200 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ duration: 0.8, delay: 0.4 }}
				>
					<Button className={s['buttonExplore']}>
						Explore Food
					</Button>
					<Link href={'#'} className={s['link']}>
						Download App
					</Link>
				</motion.div>
			</div>
			<motion.div className={s['imgContainer']}
				initial={{ opacity: 0, x: 150 }}
				animate={{ opacity: 1, x: 0 }}
				transition={{ duration: 0.8 }}

			>
				<Image src={orderGuy} alt="orderGuy" className={s['img']} />
			</motion.div>
		</section>
	);
};

export default First;