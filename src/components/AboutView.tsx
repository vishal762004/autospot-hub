/**
 * Customer-facing About page for Auto Spot Hub.
 * The page focuses on the vehicle discovery and ownership experience rather than implementation details.
 */

import React from 'react';
import { ArrowRight, Award, CalendarCheck, CarFront, Headphones, ShieldCheck, Sparkles } from 'lucide-react';

const benefits = [
  {
    icon: CarFront,
    title: 'A considered collection',
    description: 'Explore an exciting range of premium vehicles, from elegant everyday drives to extraordinary statement cars.',
  },
  {
    icon: CalendarCheck,
    title: 'Your next drive, made simple',
    description: 'Choose a vehicle and request a test-drive appointment at a time that suits your schedule.',
  },
  {
    icon: Headphones,
    title: 'Helpful, personal support',
    description: 'Get in touch with the Auto Spot Hub team whenever you need help exploring a vehicle or planning your next step.',
  },
];

export const AboutView: React.FC = () => (
  <main className="mx-auto w-full max-w-7xl px-4 py-8 text-white sm:px-6 sm:py-12 lg:px-8">
    <section className="relative isolate overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-900 shadow-2xl">
      <img
        src="/images/cars/01-rolls-royce-phantom-viii.jpg"
        alt="Elegant luxury vehicle in the Auto Spot Hub collection"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-950/25" />
      <div className="max-w-3xl px-6 py-16 sm:px-10 sm:py-24 lg:px-14 lg:py-28">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-black/30 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-300 backdrop-blur">
          <Sparkles className="h-3.5 w-3.5" /> The Auto Spot Hub Experience
        </div>
        <h1 className="text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
          Find the drive that <span className="text-amber-400">moves you.</span>
        </h1>
        <p className="mt-5 max-w-xl text-sm leading-7 text-slate-200 sm:text-base">
          Welcome to Auto Spot Hub — a place to discover remarkable vehicles, explore the details that matter, and take the next step towards a drive you’ll love.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#about-the-experience" className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300">
            Discover our approach <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>

    <section id="about-the-experience" className="grid gap-10 py-14 lg:grid-cols-[0.85fr_1.15fr] lg:items-end lg:py-20">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">More than a listing</p>
        <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">A better way to explore your next car.</h2>
      </div>
      <p className="max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
        Choosing a car should feel exciting, not complicated. We bring vehicle discovery, useful details and test-drive requests together in one clear experience — so you can take your time, compare your options and move forward with confidence.
      </p>
    </section>

    <section className="grid gap-4 md:grid-cols-3">
      {benefits.map(({ icon: Icon, title, description }) => (
        <article key={title} className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6 shadow-lg transition hover:-translate-y-1 hover:border-amber-400/40">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
            <Icon className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-white">{title}</h3>
          <p className="mt-3 text-sm leading-6 text-slate-400">{description}</p>
        </article>
      ))}
    </section>

    <section className="mt-14 overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-br from-amber-400/10 via-slate-900 to-slate-900 p-7 sm:mt-20 sm:p-10">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-amber-300"><Award className="h-5 w-5" /><span className="text-xs font-bold uppercase tracking-[0.18em]">Your journey starts here</span></div>
          <h2 className="mt-3 text-2xl font-black sm:text-3xl">Ready to find your next favourite?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">Explore the collection and discover the vehicle that feels right for you.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-sm font-semibold text-amber-300">
          <ShieldCheck className="h-5 w-5" /> A customer-first experience
        </div>
      </div>
    </section>
  </main>
);
