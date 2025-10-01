
import React from 'react';
import s from './Banner.module.scss';
import Button from "../Button/Button";

export const Banner = () => {
	return (
		<div className={s['Banner']}>
			<h1>Subscribe to get the Latest Offer</h1>
			<p>Get our daily updates by subscribing to our newspaper, please drop your email below</p>

			<div className={s['inputBlock']}>
				<input type="text" placeholder="Enter your email address" />
				<Button className={s['button']}>
					<svg xmlns="http://www.w3.org/2000/svg" width="17" height="16" viewBox="0 0 17 16" fill="none">
						<path d="M10.5239 14.3018C10.2789 14.3018 10.0527 14.1633 9.94216 13.9423L8.01296 10.0839C7.90701 9.87205 7.92521 9.61855 8.05976 9.4229L11.1739 5.2018L6.95216 8.3153C6.75651 8.4505 6.50301 8.4674 6.29111 8.3621L2.43336 6.43355C2.20196 6.3172 2.06091 6.07475 2.07521 5.81605C2.08886 5.55735 2.25591 5.33115 2.49901 5.2421L14.849 0.692097C15.0863 0.605647 15.3534 0.662197 15.5335 0.842247C15.7129 1.021 15.7714 1.2888 15.6836 1.5267L11.1336 13.8767C11.0439 14.1198 10.8184 14.2868 10.5597 14.3005C10.548 14.3011 10.5356 14.3018 10.5239 14.3018Z" fill="white" />
					</svg>
					Subscribe
				</Button>
			</div>
		</div>
	);
};
