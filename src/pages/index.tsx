import Head from "next/head";
import { Rubik } from "next/font/google";
import s from "@/styles/Home.module.scss";
import Header from "@/components/UI/Header/Header";
import First from "@/components/Sections/First/First";
import Second from "@/components/Sections/Second/Second";
import { Third } from "@/components/Sections/Third/Third";
import { Fourth } from "@/components/Sections/Fourth/Fourth";
import { Banner } from "@/components/UI/Banner/Banner";
import { Footer } from "@/components/UI/Footer/Footer";

const RubikFont = Rubik({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

export default function Home() {
  return (
    <>
      <Head>
        <title>Delivery Food App</title>
        <meta name="description" content="Created by Arslan Asadullaev <letriders@gmail.com>" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <div
        className={`${s.page} ${RubikFont.variable}`}
      >
        <First />
        <Second />
        <Third />
        <Fourth />
        <Banner />
        <Footer />
      </div>
    </>
  );
}
