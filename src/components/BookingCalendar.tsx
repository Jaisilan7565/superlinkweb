"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Clock, Globe, Loader2, Video } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { submitEnquiry } from "@/lib/submit-enquiry";
import { booking, monthNames, weekdayLong, weekdayShort } from "@/content/booking";
import { Logo } from "@/components/Header";
import { cn } from "@/lib/utils";

type Day = { y: number; m: number; d: number };

const DAY_MS = 24 * 60 * 60 * 1000;

const zonedToday = new Intl.DateTimeFormat("en-CA", {
  timeZone: booking.timezone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function todayInZone(): Day {
  const [y, m, d] = zonedToday.format(new Date()).split("-").map(Number);
  return { y, m: m - 1, d };
}

const dayValue = (day: Day) => Date.UTC(day.y, day.m, day.d);
const weekdayOf = (day: Day) => new Date(dayValue(day)).getUTCDay();
const sameDay = (a: Day, b: Day) => a.y === b.y && a.m === b.m && a.d === b.d;
const monthIndex = (value: { y: number; m: number }) => value.y * 12 + value.m;

function addDays(day: Day, amount: number): Day {
  const date = new Date(dayValue(day) + amount * DAY_MS);
  return { y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate() };
}

function buildCells(view: { y: number; m: number }): Array<Day | null> {
  const first = new Date(Date.UTC(view.y, view.m, 1));
  const daysInMonth = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: Array<Day | null> = Array.from({ length: first.getUTCDay() }, () => null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push({ y: view.y, m: view.m, d });
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function ordinal(value: number) {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  if (value % 10 === 1) return `${value}st`;
  if (value % 10 === 2) return `${value}nd`;
  if (value % 10 === 3) return `${value}rd`;
  return `${value}th`;
}

function formatDayLabel(day: Day, short = false) {
  const weekday = short ? weekdayShort[weekdayOf(day)] : weekdayLong[weekdayOf(day)];
  return `${weekday} ${ordinal(day.d)} ${monthNames[day.m]}`;
}

function formatSlot(time: string, hour12: boolean) {
  const [hours, minutes] = time.split(":").map(Number);
  if (!hour12) return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "pm" : "am"}`;
}

/** The current IST day only exists in the browser; the server renders a placeholder. */
let cachedToday: Day | null = null;
function getClientToday(): Day | null {
  if (typeof window === "undefined") return null;
  if (!cachedToday) cachedToday = todayInZone();
  return cachedToday;
}
const subscribeToNothing = () => () => {};

const input =
  "mt-2 block w-full rounded-lg border-2 border-line bg-white px-4 py-3 text-[15px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-navy focus:ring-2 focus:ring-navy/15";

/**
 * Pick a day and a time for a free demo call (from the Sosial booking
 * calendar). The request is saved for the admin panel and emailed to the
 * SuperLink inbox, like any other enquiry. The team confirms the slot.
 */
export default function BookingCalendar({ email }: { email: string }) {
  const uid = useId();
  const today = useSyncExternalStore(subscribeToNothing, getClientToday, () => null);
  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  const [selected, setSelected] = useState<Day | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [hour12, setHour12] = useState(true);
  const [sent, setSent] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const detailsRef = useRef<HTMLDivElement | null>(null);

  // Bring the details form into view after a time is picked.
  useEffect(() => {
    if (!slot) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [slot]);

  const id = (name: string) => `${uid}-${name}`;
  const earliest = today ? addDays(today, booking.leadDays) : null;
  const activeView = view ?? (today ? { y: today.y, m: today.m } : null);
  const cells = activeView ? buildCells(activeView) : [];
  const canGoPrev = Boolean(today && activeView && monthIndex(activeView) > monthIndex({ y: today.y, m: today.m }));
  const canGoNext = Boolean(
    today && activeView && monthIndex(activeView) < monthIndex({ y: today.y, m: today.m }) + booking.monthsAhead,
  );

  const shiftMonth = (delta: number) => {
    if (!activeView) return;
    const next = new Date(Date.UTC(activeView.y, activeView.m + delta, 1));
    setView({ y: next.getUTCFullYear(), m: next.getUTCMonth() });
  };

  const pickDay = (day: Day) => {
    setSelected(day);
    setSlot(null);
    setFailure(null);
  };

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !slot) return;
    const data = new FormData(event.currentTarget);
    const note = String(data.get("note") ?? "").trim();
    data.set("topic", "Free demo call");
    data.set(
      "message",
      [
        `Demo call request: ${formatDayLabel(selected)} at ${formatSlot(slot, false)} ${booking.timezoneLabel} (${booking.durationLabel})`,
        "",
        note || "No additional notes.",
      ].join("\n"),
    );
    setFailure(null);
    startTransition(async () => {
      try {
        const res = await submitEnquiry(data);
        if (res.ok) setSent(true);
        else setFailure(res.error);
      } catch {
        setFailure(`Your request did not send. Please try again, or email ${email}.`);
      }
    });
  }

  if (sent && selected && slot) {
    return (
      <div role="status" aria-live="polite" className="card mx-auto flex max-w-2xl flex-col items-center px-6 py-10 text-center sm:px-10">
        <span className="grid size-12 place-items-center rounded-full border-2 border-ink bg-green text-white">
          <Check aria-hidden className="size-5" strokeWidth={2.4} />
        </span>
        <h3 className="mt-5 text-2xl font-bold">Slot requested. Thank you.</h3>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-body">
          You asked for{" "}
          <span className="font-semibold text-ink">
            {formatDayLabel(selected)}, {formatSlot(slot, hour12)} IST
          </span>
          . Our team will call you to confirm the slot.
        </p>
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setSlot(null);
          }}
          className="mt-6 text-[14px] font-semibold text-navy underline underline-offset-4"
        >
          Choose another time
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="card overflow-hidden">
        <div className="grid divide-y divide-ink/10 lg:grid-cols-[1.02fr_1.42fr_1fr] lg:divide-x lg:divide-y-0">
          {/* Meeting details */}
          <div className="p-6 sm:p-7">
            <Logo compact />
            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">SuperLink IT Services</p>
            <h3 className="mt-1.5 text-[22px] font-bold">30 min free demo call</h3>
            <div className="mt-5 flex flex-col gap-3 text-[14.5px] text-body">
              <span className="inline-flex items-center gap-2.5">
                <Clock aria-hidden className="size-4 shrink-0 text-green" strokeWidth={1.8} />
                {booking.durationLabel}
              </span>
              <span className="inline-flex items-center gap-2.5">
                <Video aria-hidden className="size-4 shrink-0 text-green" strokeWidth={1.8} />
                {booking.meetingLabel}
              </span>
              <span className="inline-flex items-center gap-2.5">
                <Globe aria-hidden className="size-4 shrink-0 text-green" strokeWidth={1.8} />
                {booking.timezoneLabel}
              </span>
            </div>
            <p className="mt-6 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
              No pitch deck, no pressure. We look at how your business runs today and show you what to automate first.
            </p>
          </div>

          {/* Month and day picker */}
          <div className="p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <p className="font-heading text-[18px] font-bold text-ink">
                {activeView ? `${monthNames[activeView.m]} ${activeView.y}` : " "}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  disabled={!canGoPrev}
                  aria-label="Previous month"
                  className="grid size-9 place-items-center rounded-full border-2 border-line text-ink transition-colors hover:border-navy hover:text-navy disabled:pointer-events-none disabled:opacity-25"
                >
                  <ArrowLeft aria-hidden className="size-3.5" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  disabled={!canGoNext}
                  aria-label="Next month"
                  className="grid size-9 place-items-center rounded-full border-2 border-line text-ink transition-colors hover:border-navy hover:text-navy disabled:pointer-events-none disabled:opacity-25"
                >
                  <ArrowRight aria-hidden className="size-3.5" strokeWidth={2} />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-7 gap-1" aria-hidden>
              {weekdayShort.map((day) => (
                <span key={day} className="pb-1 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  {day}
                </span>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-7 gap-1">
              {activeView
                ? cells.map((cell, index) => {
                    if (!cell) return <span key={`empty-${index}`} aria-hidden />;
                    const disabled = Boolean(
                      !earliest || dayValue(cell) < dayValue(earliest) || !booking.openWeekdays.includes(weekdayOf(cell)),
                    );
                    const isSelected = selected ? sameDay(cell, selected) : false;
                    const isToday = today ? sameDay(cell, today) : false;
                    return (
                      <button
                        key={dayValue(cell)}
                        type="button"
                        onClick={() => pickDay(cell)}
                        disabled={disabled}
                        aria-pressed={isSelected}
                        aria-label={formatDayLabel(cell)}
                        className={cn(
                          "relative flex h-10 items-center justify-center rounded-lg text-[14.5px] font-medium tabular-nums transition-colors sm:h-11",
                          isSelected
                            ? "bg-green text-white"
                            : disabled
                              ? "cursor-not-allowed text-ink/25"
                              : "text-ink hover:bg-navy-50 hover:text-navy",
                        )}
                      >
                        {cell.d}
                        {isToday && !isSelected ? <span aria-hidden className="absolute bottom-1 size-1 rounded-full bg-green" /> : null}
                      </button>
                    );
                  })
                : Array.from({ length: 35 }, (_, index) => (
                    <span key={`skeleton-${index}`} aria-hidden className="h-10 rounded-lg bg-mist sm:h-11" />
                  ))}
            </div>

            <p className="mt-4 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
              <span aria-hidden className="size-1 rounded-full bg-green" />
              Today
              <span className="ml-auto normal-case tracking-normal">Open Mon&ndash;Sat</span>
            </p>
          </div>

          {/* Time slots */}
          <div className="p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <p className="font-heading text-[17px] font-bold text-ink">{selected ? formatDayLabel(selected, true) : "Pick a day"}</p>
              <div className="flex rounded-full border-2 border-line p-0.5">
                {[
                  { label: "12h", value: true },
                  { label: "24h", value: false },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => setHour12(option.value)}
                    aria-pressed={hour12 === option.value}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] transition-colors",
                      hour12 === option.value ? "bg-navy text-white" : "text-muted hover:text-ink",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {selected ? (
              <div data-lenis-prevent className="mt-4 grid max-h-[19rem] grid-cols-2 gap-2 overflow-y-auto pr-1">
                {booking.slotTimes.map((time) => {
                  const active = slot === time;
                  return (
                    <button
                      key={time}
                      type="button"
                      onClick={() => setSlot(time)}
                      aria-pressed={active}
                      className={cn(
                        "h-10 rounded-lg border-2 text-[13.5px] font-medium tabular-nums transition-colors",
                        active
                          ? "border-navy bg-navy text-white"
                          : "border-line bg-white text-ink hover:border-navy hover:text-navy",
                      )}
                    >
                      {formatSlot(time, hour12)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 max-w-[16rem] text-[14px] leading-relaxed text-muted">
                Choose a day in the calendar, then pick a time that suits you.
              </p>
            )}
          </div>
        </div>
      </div>

      {slot && selected ? (
        <div ref={detailsRef} className="card mt-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Your slot</p>
              <p className="mt-1.5 font-heading text-[19px] font-bold text-ink">
                {formatDayLabel(selected)} <span className="text-ink/30">&middot;</span> {formatSlot(slot, hour12)}{" "}
                <span className="text-[12px] font-medium uppercase tracking-[0.1em] text-muted">IST</span>
              </p>
            </div>
            <button type="button" onClick={() => setSlot(null)} className="text-[14px] font-semibold text-navy underline underline-offset-4">
              Change time
            </button>
          </div>

          <form onSubmit={onSubmit} className="relative mt-5">
            {/* Honeypot for bots: hidden from people and screen readers */}
            <input type="text" name="sl_trap" tabIndex={-1} autoComplete="new-password" data-lpignore="true" data-1p-ignore="true" data-form-type="other" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

            <div className="grid gap-x-4 gap-y-5 sm:grid-cols-3">
              <label htmlFor={id("name")} className="block text-[14px] font-semibold text-ink">
                Your name <span className="text-green">*</span>
                <input id={id("name")} name="name" required minLength={2} autoComplete="name" placeholder="Your name" className={input} />
              </label>
              <label htmlFor={id("phone")} className="block text-[14px] font-semibold text-ink">
                Phone <span className="text-green">*</span>
                <input id={id("phone")} name="phone" required type="tel" inputMode="tel" autoComplete="tel" pattern="[0-9+\s\-]{8,15}" placeholder="+91" className={input} />
              </label>
              <label htmlFor={id("email")} className="block text-[14px] font-semibold text-ink">
                Email
                <input id={id("email")} name="email" type="email" autoComplete="email" placeholder="you@company.com" className={input} />
              </label>
            </div>
            <label htmlFor={id("note")} className="mt-5 block text-[14px] font-semibold text-ink">
              What would you like to see?
              <textarea id={id("note")} name="note" rows={2} placeholder="Your business, the software you are interested in, and anything we should prepare." className={cn(input, "resize-none")} />
            </label>
            <input type="hidden" name="company" value="" />

            {failure ? (
              <p role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[14px] font-medium leading-relaxed text-amber-900">
                {failure}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={pending}
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-lg border-2 border-ink bg-navy px-6 text-[15px] font-semibold text-white shadow-hard-sm transition-[transform,box-shadow] duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-hard active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:pointer-events-none disabled:opacity-60"
              >
                {pending ? (
                  <>
                    <Loader2 aria-hidden className="size-4 animate-spin" /> Sending
                  </>
                ) : (
                  <>
                    Request this slot
                    <ArrowUpRight aria-hidden className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" strokeWidth={2} />
                  </>
                )}
              </button>
              <p className="text-[13px] leading-snug text-muted">
                We confirm every slot by phone or email. Prefer writing?{" "}
                <a href={`mailto:${email}`} className="font-semibold text-navy underline underline-offset-4">{email}</a>
              </p>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
