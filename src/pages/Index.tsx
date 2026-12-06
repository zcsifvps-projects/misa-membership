import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Scale, Shield, CreditCard, Plus, Minus } from 'lucide-react';
import { UsersRound } from '@/components/animate-ui/icons/users-round';
import { ChartLine } from '@/components/animate-ui/icons/chart-line';
import { RadioTower } from '@/components/animate-ui/icons/radio-tower';
import { Blocks } from '@/components/animate-ui/icons/blocks';
import { User } from '@/components/animate-ui/icons/user';
import { Upload } from '@/components/animate-ui/icons/upload';
import { Kanban } from '@/components/animate-ui/icons/kanban';
import { BadgeCheck } from '@/components/animate-ui/icons/badge-check';

const Index = () => {
  useEffect(() => {
    const els = document.querySelectorAll('.reveal');
    const io = new IntersectionObserver(
      (entries) => {
        // Elements that arrive together (a row of cards) enter 60ms apart, capped so nothing waits long.
        entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
          (entry.target as HTMLElement).style.setProperty('--reveal-delay', `${Math.min(i, 5) * 60}ms`);
          entry.target.classList.add('reveal-visible');
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const features = [
    { icon: Scale, title: 'Legal Defense Fund', description: 'Access legal support for journalists facing persecution for exercising their right to freedom of expression.' },
    { icon: RadioTower, title: 'Networking & Advocacy', description: 'Connect with local and international bodies pushing for freedom of expression and media rights.' },
    { icon: Blocks, title: 'Capacity Development', description: 'Build your professional skills through training programs, workshops, and development opportunities.' },
    { icon: Shield, title: 'Professional Credibility', description: 'Associate with a credible and professional media body recognized across the SADC region.' },
    { icon: UsersRound, title: 'Community & Support', description: 'Contribute to a better media operating environment alongside fellow media professionals.' },
    { icon: ChartLine, title: 'Reference & Recognition', description: 'Receive reference letters and professional endorsements as a recognized MISA Zambia member.' },
  ];

  const memberTypes = [
    { title: 'Individual Members', body: 'All journalists and media practitioners, as well as those with an interest in media issues, can become members. Journalism and media studies students can join as student members with an endorsement from their institution.', note: 'Politicians and members of the police, military and secret services are not eligible for individual membership.' },
    { title: 'Institutional Members', body: 'Media houses such as radio stations, newspapers and online publishers can become institutional members.', note: 'State-owned media houses are not eligible; their employees may instead join as individual members.' },
    { title: 'Associate Members', body: 'Media training institutions, journalists\u2019 associations and organisations that share MISA Zambia\u2019s values can become associate members.', note: 'Associate members pay half the price of the membership category they apply for.' },
  ];

  const fees = [
    { tier: 'Gold', price: 'K500', detail: 'More than 10 years\u2019 experience with MISA Zambia' },
    { tier: 'Silver', price: 'K300', detail: '5\u20139 years\u2019 experience with MISA Zambia' },
    { tier: 'Bronze', price: 'K200', detail: 'Under 5 years\u2019 experience with MISA Zambia' },
    { tier: 'Student', price: 'K100', detail: 'For journalism/media studies students (institution-endorsed)' },
    { tier: 'Institutional', price: 'K2,000', detail: 'For eligible media houses' },
    { tier: 'Associate', price: '50%', detail: 'Half the fee of the category applied for' },
  ];

  const steps = [
    { icon: User, title: 'Register', description: 'Create your account online in minutes \u2014 no paper forms.' },
    { icon: Upload, title: 'Apply & Upload', description: 'Complete your application and upload your supporting documents securely.' },
    { icon: Kanban, title: 'Get Reviewed', description: 'The MISA Zambia Secretariat reviews your application and keeps you informed.' },
    { icon: CreditCard, title: 'Pay Online', description: 'Once approved, pay your membership fee securely by mobile money.' },
    { icon: BadgeCheck, title: 'Get Certified', description: 'Receive your official digital membership certificate and Member ID instantly.' },
  ];

  const faqs = [
    { q: 'Who can become a MISA Zambia member?', a: 'Journalists, media practitioners and those interested in media issues can join as individual members. Students can join with an institution endorsement. Media houses can join as institutional members, and aligned organisations as associate members. Politicians, police, military and secret service members are not eligible for individual membership, and state-owned media houses are not eligible for institutional membership.' },
    { q: 'How do I become a member or renew my membership?', a: 'Everything is done online through this platform. Register for an account, complete your membership application, upload your documents, and \u2014 once approved \u2014 pay your fee online. Renewals work the same way: you\u2019ll be reminded before your membership expires and can renew in a few clicks.' },
    { q: 'How do I pay my membership fee?', a: 'After your application is approved, you pay securely online through the platform using mobile money (Airtel, MTN or Zamtel). You\u2019ll receive a receipt by email and your membership activates immediately.' },
    { q: 'Will I get my money back if my application is rejected?', a: 'Yes. If your application is not accepted, your fee is refunded in full. If you have any membership questions, contact the MISA Zambia Secretariat at info@misazambia.org.uk.' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <nav className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap justify-between items-center gap-3 h-24">
            <div className="flex items-center gap-4">
              <img src="/misa-logo.png" alt="MISA Zambia Logo" className="w-20 h-20 object-contain" />
            </div>
            <div className="flex items-center gap-4">
              <Link to="/login"><Button variant="ghost" className="text-gray-700 hover:text-gray-900 transition-colors">Sign In</Button></Link>
              <Link to="/register"><Button className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white">Get Started</Button></Link>
            </div>
          </div>
        </div>
      </nav>

      <section className="py-12 sm:py-20 px-4">
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-gray-900 mb-6 leading-tight tracking-tight hero-in" style={{ '--i': 0 } as React.CSSProperties}>
            Welcome to<br />
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">MISA Zambia Membership Platform</span>
          </h1>
          <p className="text-base sm:text-xl text-gray-600 max-w-3xl mx-auto mb-8 hero-in" style={{ '--i': 1 } as React.CSSProperties}>As a MISA Zambia member, you help build the strength and legitimacy we need to keep fighting for media freedom and freedom of expression in our country.</p>
          <div className="flex justify-center hero-in" style={{ '--i': 2 } as React.CSSProperties}>
            <a href="#how-it-works"><Button size="lg" variant="outline" className="hover:bg-blue-600 hover:text-white hover:border-blue-600">How It Works</Button></a>
          </div>
        </div>
      </section>

      <section id="benefits" className="py-14 md:py-16 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Member Benefits</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight text-gray-900">Why Join MISA Zambia?</h2>
            <p className="mt-4 text-gray-600 max-w-2xl mx-auto text-lg">There are many benefits to becoming a MISA Zambia member, from legal support to professional development.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title} className="group h-full border border-slate-200 shadow-sm transition-[transform,box-shadow,border-color] duration-200 ease-out-strong hover:shadow-lg hover:border-blue-200 hover:-translate-y-0.5 reveal">
                <CardContent className="p-6 text-center">
                  <div className="mb-4 mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white"><feature.icon className="h-6 w-6" animateOnHover /></div>
                  <h3 className="text-lg font-semibold text-gray-900">{feature.title}</h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="who" className="py-14 md:py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Eligibility</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight text-gray-900">Who Can Become a Member?</h2>
            <p className="mt-4 text-gray-600 max-w-2xl mx-auto text-lg">MISA Zambia welcomes members across the media community, in three categories.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {memberTypes.map((t) => (
              <Card key={t.title} className="h-full border border-slate-200 shadow-sm transition-[transform,box-shadow] duration-200 ease-out-strong hover:shadow-lg hover:-translate-y-0.5 reveal">
                <CardContent className="p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">{t.title}</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">{t.body}</p>
                  <p className="text-sm text-amber-800 bg-amber-50 border-l-2 border-amber-400 pl-3 py-2 rounded-r">{t.note}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="fees" className="py-14 md:py-16 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Membership Fees</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight text-gray-900">Annual Membership Fees</h2>
            <p className="mt-4 text-gray-600 max-w-2xl mx-auto text-lg">Individual fees are based on your years of experience with MISA Zambia.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto">
            {fees.map((f) => (
              <Card key={f.tier} className="border border-slate-200 shadow-sm transition-[transform,box-shadow] duration-200 ease-out-strong hover:shadow-lg hover:-translate-y-0.5 reveal">
                <CardContent className="p-6 text-center">
                  <h3 className="text-lg font-semibold text-gray-900">{f.tier}</h3>
                  <p className="my-2 text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{f.price}</p>
                  <p className="text-sm text-gray-600">{f.detail}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-14 md:py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Getting Started</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight text-gray-900">How It Works</h2>
            <p className="mt-4 text-gray-600 max-w-2xl mx-auto text-lg">Becoming a member is now fully online — no paper forms, no trips to the Secretariat.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((s, i) => (
              <div key={s.title} className="text-center reveal">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition-transform hover:scale-110"><s.icon className="h-7 w-7" animateOnHover /></div>
                <div className="text-xs font-bold text-blue-600 mb-1">STEP {i + 1}</div>
                <h3 className="font-semibold text-gray-900">{s.title}</h3>
                <p className="mt-1 text-sm text-gray-600">{s.description}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-12 reveal">
            <Link to="/register"><Button size="lg" className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white">Start Your Application</Button></Link>
          </div>
        </div>
      </section>

      <section id="faq" className="py-14 md:py-16 bg-white">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="text-center mb-14 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Questions</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight text-gray-900">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-4">
            {faqs.map((f) => (
              <details key={f.q} className="group border border-slate-200 rounded-lg bg-white shadow-sm transition-shadow duration-200 hover:shadow-md reveal">
                <summary className="flex items-center justify-between cursor-pointer p-5 font-semibold text-gray-900 list-none">
                  {f.q}
                  <span className="ml-4 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-blue-600 text-blue-600">
                    <Plus className="h-4 w-4 group-open:hidden" />
                    <Minus className="h-4 w-4 hidden group-open:block" />
                  </span>
                </summary>
                <div className="px-5 pb-5 text-gray-600 leading-relaxed">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-gray-900 text-gray-400 py-12 px-4">
        <div className="max-w-7xl mx-auto text-center">
          <div className="flex items-center justify-center gap-4 mb-6">
            <img src="/misa-logo.png" alt="MISA Zambia Logo" className="w-20 h-20 object-contain" />
            <span className="text-3xl font-bold text-white">MISA Zambia</span>
          </div>
          <p className="text-sm">&copy; 2026 MISA Zambia. All rights reserved.<br /><br /> Developed By <a href="https://www.zcsfi-foundation.org" className="text-blue-400 hover:text-blue-300">Zambian Cyber Security Initiative Foundation</a></p>
        </div>
      </footer>

      <style dangerouslySetInnerHTML={{ __html: `
        /* The old .reveal rule set a 600ms transition on every card, which silently overrode the cards' own
           hover transition (so hovers felt sluggish). The entrance is now a one-shot animation with
           'backwards' fill: it never leaves a transform behind, so hover effects work normally afterwards. */
        .reveal { opacity: 0; }
        .reveal-visible { opacity: 1; animation: reveal-in 500ms var(--ease-out) var(--reveal-delay, 0ms) backwards; }
        .hero-in { animation: reveal-in 600ms var(--ease-out) calc(var(--i, 0) * 70ms) backwards; }
        details[open] > :not(summary) { animation: faq-in 200ms var(--ease-out); }
        @media (prefers-reduced-motion: reduce) {
          .reveal-visible, .hero-in { animation: reveal-fade 300ms ease backwards; }
          details[open] > :not(summary) { animation: none; }
        }
      `}} />
    </div>
  );
};

export default Index;
