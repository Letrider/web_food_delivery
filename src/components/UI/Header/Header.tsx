import React from 'react';
import s from './Header.module.scss';
import { SearchIcon } from "../Icons/SearchIcon/SearchIcon";
import CartIcon from "../Icons/CartIcon/CartIcon";
import Button from "../Button/Button";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";

const Header = () => {
	const currentRoute = usePathname();
	console.log('c', currentRoute);

	return (
		<motion.header
			initial={{ opacity: 0, y: -200 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 1.2, delay: 0.2 }}
			className={s['header']}>
			<h1><p>E</p>Food</h1>
			<div className={s['block']}>
				<ul>
					<li className={`${currentRoute == '/' ? s['active'] : ''}`}>Home</li>
					<li className={`${currentRoute == '/service' ? s['active'] : ''}`}>Service</li>
					<li className={`${currentRoute == '/top' ? s['active'] : ''}`}>Top cities</li>
					<li className={`${currentRoute == '/contract' ? s['active'] : ''}`}>Contract</li>
				</ul>
				<div className={s['iconsBlock']}>
					<SearchIcon />
					<div className={s['cartIconContainer']}>
						<CartIcon className={s['cartIcon']} />
					</div>
				</div>

				<Button className={s['signUp']} onClick={() => { }}>Sign Up</Button>
			</div>
		</motion.header>
	);
};

export default Header;