'use client'

import { LanguageSwitcher } from '@/components/app/language-switcher'
import { ThemeToggle } from '@/components/app/theme-toggle'
import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { t } from '@/lib/i18n'
import {
	BookOpen,
	ChartNoAxesColumn,
	ClipboardList,
	Home,
	Languages,
	Menu,
	Trophy,
	UserRound,
	Users,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLanguage } from '@/components/providers/language-provider'

const primaryNav = [{ href: '/', key: 'home', icon: Home }] as const

export function BottomNav() {
	const pathname = usePathname()
	const { language } = useLanguage()
	const copy = t(language)
	const [openMenu, setOpenMenu] = useState<
		'activity1' | 'activity2' | 'activity3' | 'more' | null
	>(null)
	const [languageMenuOpen, setLanguageMenuOpen] = useState(false)

	const activityMenus = useMemo(
			() => [
			{
				id: 'activity1' as const,
				badge: '1',
				label: copy.activityOne,
				title: copy.activityOne,
				items: [
					// { href: "/alphabet", label: copy.alphabet, icon: BookOpen },
					// { href: "/numbers", label: copy.numbers, icon: Hash },
					// { href: "/hearing", label: copy.hearing, icon: AudioLines },
					// { href: "/speak", label: copy.speak, icon: Mic },
					// { href: "/flashcards", label: copy.flashcards, icon: BookOpen },
					// { href: "/word-quiz", label: copy.wordQuiz, icon: ClipboardList },
				],
			},
			{
				id: 'activity2' as const,
				badge: '2',
				label: copy.activityTwo,
				title: copy.activityTwo,
				items: [
					// { href: "/match", label: copy.matching, icon: BookOpen },
					// { href: "/unscramble", label: copy.unscramble, icon: BookOpen },
					// { href: "/patterns", label: copy.patterns, icon: BookOpen },
					// { href: "/quiz", label: copy.liveQuiz, icon: Trophy },
				],
			},
			{
				id: 'activity3' as const,
				badge: '3',
				label: copy.activityThree,
				title: copy.activityThree,
				items: [],
			},
			{
				id: 'more' as const,
				label: copy.more,
				title: copy.allActivities,
				items: [
					{ href: '/dictionary', label: copy.dictionary, icon: BookOpen },
					{
						href: '/confidence-poll',
						label: copy.confidencePoll,
						icon: ClipboardList,
					},
					{
						href: '/priority-poll',
						label: copy.priorityPoll,
						icon: ClipboardList,
					},
					{ href: '/progress', label: copy.progress, icon: ChartNoAxesColumn },
					{ href: '/leaderboard', label: copy.leaderboard, icon: Trophy },
					{ href: '/volunteer', label: copy.volunteer, icon: Users },
					{ href: '/profile', label: copy.profile, icon: UserRound },
				],
			},
		],
		[copy],
	)

	const menuById = Object.fromEntries(
		activityMenus.map((menu) => [menu.id, menu]),
	)
	const openMenuItems = openMenu ? menuById[openMenu]?.items ?? [] : []
	const moreActive = activityMenus
		.find((menu) => menu.id === 'more')
		?.items.some((item) => pathname.startsWith(item.href))

	return (
		<>
			<LanguageSwitcher
				hideTrigger
				open={languageMenuOpen}
				onOpenChange={setLanguageMenuOpen}
			/>
			{openMenu ? (
				<div className="fixed inset-0 z-50 mx-auto max-w-xl bg-slate-900/45 backdrop-blur-sm">
					<button
						type="button"
						aria-label="Close activities menu"
						className="h-full w-full"
						onClick={() => setOpenMenu(null)}
					/>
					<div className="absolute inset-x-0 bottom-0 rounded-t-[2rem] border-t-2 border-sky-200 bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-2xl">
						<p className="text-lg font-black tracking-wide text-slate-900">
							{menuById[openMenu]?.title}
						</p>
						{openMenu === 'more' ? (
							<div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
								<button
									type="button"
									onClick={() => {
										setOpenMenu(null)
										setLanguageMenuOpen(true)
									}}
									aria-label={copy.selectLanguage}
									className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-cyan-500 to-blue-500 px-4 text-base font-extrabold text-white shadow-sm transition-colors hover:from-cyan-500/90 hover:to-blue-500/90"
								>
									<Languages className="h-5 w-5" />
									{copy.selectLanguage}
								</button>
								<ThemeToggle
									className="h-12 w-full justify-center rounded-2xl text-base font-extrabold"
									showLabel
								/>
							</div>
						) : null}
						{openMenuItems.length > 0 ? (
							<ul className="mt-4 grid grid-cols-2 gap-3">
								{openMenuItems.map((item) => {
									const Icon = item.icon
									const active = pathname.startsWith(item.href)

									return (
										<li key={item.href}>
											<Link
												href={item.href}
												onClick={() => setOpenMenu(null)}
												className={cn(
													'flex min-h-16 items-center gap-3 rounded-2xl px-4 text-base font-extrabold transition-colors',
													active
														? 'bg-linear-to-r from-emerald-500 to-cyan-500 text-white shadow-sm'
														: 'bg-sky-100 text-slate-800 hover:bg-sky-200',
												)}
											>
												<Icon className="h-5 w-5" />
												{item.label}
											</Link>
										</li>
									)
								})}
							</ul>
						) : (
							<div className="mt-4 rounded-3xl bg-linear-to-r from-orange-500 via-pink-500 to-fuchsia-600 px-6 py-8 text-center text-white shadow-lg">
								<p className="text-2xl font-black tracking-wide">
									{copy.comingSoon}
								</p>
							</div>
						)}
					</div>
				</div>
			) : null}
			<nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl border-t-2 border-sky-200/80 bg-white/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur supports-[backdrop-filter]:bg-white/90">
				<ul className={cn('grid grid-cols-5 gap-1 px-2')}>
					{primaryNav.map((item) => {
						const Icon = item.icon
						const label = copy[item.key]
						const active =
							item.href === '/'
								? pathname === '/'
								: pathname.startsWith(item.href)

						return (
							<li key={item.href}>
								<Link
									href={item.href}
									className={cn(
										'flex min-h-14 flex-col items-center justify-center rounded-2xl text-xs font-bold transition-colors',
										active
											? 'bg-linear-to-r from-emerald-500 to-cyan-500 text-white shadow-sm'
											: 'text-slate-500 hover:bg-sky-50',
									)}
								>
									<Icon className="mb-1 h-4 w-4" />
									{label}
								</Link>
							</li>
						)
					})}
					{activityMenus.map((menu) => {
						const active = menu.items.some((item) =>
							pathname.startsWith(item.href),
						)
						const isMore = menu.id === 'more'
						const Icon = isMore ? Menu : null

						return (
							<li key={menu.id}>
								<button
									type="button"
									onClick={() => setOpenMenu(menu.id)}
									className={cn(
										'flex min-h-14 w-full flex-col items-center justify-center rounded-2xl text-xs font-bold transition-colors',
										active || (isMore && moreActive)
											? 'bg-linear-to-r from-emerald-500 to-cyan-500 text-white shadow-sm'
											: 'text-slate-500 hover:bg-sky-50',
									)}
								>
									{Icon ? (
										<Icon className="mb-1 h-4 w-4" />
									) : (
										<span className="mb-1 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-emerald-500 bg-white text-sm font-black leading-none text-emerald-600 shadow-[0_6px_16px_-10px_rgba(16,185,129,0.7)]">
											{menu.badge}
										</span>
									)}
									{menu.label}
								</button>
							</li>
						)
					})}
				</ul>
			</nav>
		</>
	)
}
