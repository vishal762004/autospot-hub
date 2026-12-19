/**
 * @file ContactView.tsx
 * @description Contact Us component with EmailJS-powered contact form.
 */

import React, { useState } from 'react';
import { User, Phone, Mail, Clock, MapPin, Send, CheckCircle2 } from 'lucide-react';
import { SITE_CONTACT } from '../data/siteConfig';
import {
  isValidEmailAddress,
  isValidFullName,
} from '../utils/inputValidation';

export const ContactView: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);
    setIsSent(false);

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (!isValidFullName(cleanName)) {
      setSendError('Please enter a valid full legal name.');
      return;
    }

    if (!isValidEmailAddress(cleanEmail)) {
      setSendError('Please enter a valid email address.');
      return;
    }

    if (!cleanSubject || cleanSubject.length > 150) {
      setSendError('Please enter a subject (maximum 150 characters).');
      return;
    }

    if (!cleanMessage || cleanMessage.length > 5000) {
      setSendError('Please enter a message (maximum 5000 characters).');
      return;
    }

    const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;
    const serviceId = import.meta.env.VITE_EMAILJS_CUSTOMER_SERVICE_ID;
    const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;

    if (!publicKey || !serviceId || !templateId) {
      console.error('Contact form message service is missing one or more required settings.');
      setSendError(`Our message service is temporarily unavailable. Please email us directly at ${SITE_CONTACT.email}.`);
      return;
    }

    setIsSending(true);

    try {
      const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          template_params: {
            to_email: SITE_CONTACT.email,
            from_name: 'Auto Spot Hub',
            from_email: cleanEmail,
            reply_to: cleanEmail,
            subject: cleanSubject,
            message: [
              'A new contact enquiry was received through the Auto Spot Hub website.',
              '',
              `Name: ${cleanName}`,
              `Email: ${cleanEmail}`,
              `Subject: ${cleanSubject}`,
              '',
              'Message:',
              cleanMessage,
            ].join('\n'),
          },
        }),
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(detail || 'The message service rejected the request.');
      }

      setIsSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (error) {
      console.error('Contact email delivery failed:', error);
      setSendError(`We could not send your message just now. Please try again or email us directly at ${SITE_CONTACT.email}.`);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-white">
      <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold uppercase">
          <Phone className="w-3.5 h-3.5" />
          <span>Concierge Desk</span>
        </div>
        <h2 className="text-3xl font-black text-white tracking-tight">
          GET IN TOUCH WITH US
        </h2>
        <p className="text-slate-400 text-sm">
          Have questions regarding luxury car customization, test drives, or payment options? Contact our team.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
          <h3 className="text-xl font-bold text-white border-b border-slate-800 pb-3">
            Dealership Information
          </h3>

          <div className="space-y-4 text-xs sm:text-sm">
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <User className="w-5 h-5" />
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[10px] uppercase">Founders & Management</p>
                <p className="font-bold text-white text-base">Auto Spot Hub Support Team</p>
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <Phone className="w-5 h-5" />
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[10px] uppercase">Phone & WhatsApp</p>
                <div className="flex flex-wrap items-center gap-3">
                  <a href={SITE_CONTACT.phoneHref} className="font-bold text-amber-400 text-base hover:text-amber-300 hover:underline">{SITE_CONTACT.phoneDisplay}</a>
                  <a href={SITE_CONTACT.whatsappHref} target="_blank" rel="noreferrer" className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 hover:underline">WhatsApp</a>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[10px] uppercase">Official Support Email</p>
                <p className="font-bold text-white text-base"><a href={SITE_CONTACT.emailHref} className="hover:text-amber-300 hover:underline">{SITE_CONTACT.email}</a></p>
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[10px] uppercase">Showroom Business Hours</p>
                <p className="font-bold text-white">Monday - Saturday: 9:00 AM - 6:00 PM (IST)</p>
                <p className="text-slate-500 text-[10px]">Sunday: Closed</p>
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[10px] uppercase">Showroom Headquarters</p>
                <p className="font-bold text-white">Demo showroom location â€” configure before deployment</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
          <h3 className="text-xl font-bold text-white border-b border-slate-800 pb-3">
            Send us a Message
          </h3>

          {isSent ? (
            <div className="py-12 text-center space-y-3 bg-slate-950 border border-slate-800 rounded-2xl p-6">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto animate-bounce" />
              <h4 className="text-lg font-bold text-white">Message Accepted for Delivery</h4>
              <p className="text-xs text-slate-400">
                Thank you. Our email provider accepted your enquiry for delivery to {SITE_CONTACT.email}. We will reply using the email address you provided. If the message does not appear in that inbox, check Spam and All Mail, then review EmailJS Email History.
              </p>
              <button type="button" onClick={() => setIsSent(false)} className="text-xs font-semibold text-amber-400 hover:underline">Send another message</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              {sendError && (
                <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300">{sendError}</div>
              )}

              <div>
                <label className="block text-slate-400 font-medium mb-1">Your Legal Name</label>
                <input type="text" placeholder="Enter your full name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-xl focus:outline-none focus:border-amber-400" />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Email Address</label>
                <input type="email" placeholder="e.g. name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-xl focus:outline-none focus:border-amber-400" />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Subject</label>
                <input type="text" placeholder="e.g. Inquiring about Rolls-Royce Phantom VIII" value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={150} className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-xl focus:outline-none focus:border-amber-400" />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Your Message / Request</label>
                <textarea placeholder="Describe your inquiry, custom vehicle requirements, or finance questions..." value={message} onChange={(e) => setMessage(e.target.value)} required maxLength={5000} rows={4} className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-xl focus:outline-none focus:border-amber-400" />
              </div>

              <button type="submit" disabled={isSending} className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 disabled:cursor-not-allowed disabled:opacity-60">
                <Send className="w-4 h-4" />
                <span>{isSending ? 'Sending Message...' : 'Send Message'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
