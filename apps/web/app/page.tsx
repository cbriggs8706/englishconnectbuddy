'use client'

import { AppShell } from '@/components/app/app-shell'
import { GameCard } from '@/components/app/game-card'
import { HomeInstallPrompt } from '@/components/app/home-install-prompt'
import { useCourseProgress } from '@/components/app/use-course-progress'
import { useCurriculum } from '@/components/app/use-curriculum'
import { useAuth } from '@/components/providers/auth-provider'
import { useLanguage } from '@/components/providers/language-provider'
import { ActivitySectionHeader } from '@/components/ui/activity-section-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { t } from '@/lib/i18n'
import { fetchMyStreak } from '@/lib/streak'
import { Language, UserStreak } from '@/lib/types'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type MouseEvent, useEffect, useState } from 'react'

export default function Home() {
	const { language } = useLanguage()
	const copy = t(language)
	const homePageCopyByLanguage: Record<
		Language,
		{
			memorizeVocabulary: string
			practicePatterns: string
			usePatterns: string
			extras: string
			newVocabTitle: string
			newVocabDescription: string
			speakDescription: string
			questionsTitle: string
			questionsDescription: string
			conversationsTitle: string
			conversationsDescription: string
		}
	> = {
		en: {
			memorizeVocabulary: 'Memorize Vocabulary',
			practicePatterns: 'Practice Pattern 1 and 2',
			usePatterns: 'Use the Patterns',
			extras: 'Extras',
			newVocabTitle: 'New Vocab',
			newVocabDescription:
				'Show one lesson word at a time with a giant image, Spanish text, and audio.',
			speakDescription:
				'Speak the English answer from an image, translation, or cloze phrase.',
			questionsTitle: 'Questions',
			questionsDescription:
				"Build 4 real-life questions and answers from this week's lesson, then check them off as you use them.",
			conversationsTitle: 'Conversations',
			conversationsDescription:
				'Practice assigned lesson phrases and repeat them to earn 50 points each week.',
		},
		es: {
			memorizeVocabulary: 'Memoriza vocabulario',
			practicePatterns: 'Practica los patrones 1 y 2',
			usePatterns: 'Usa los patrones',
			extras: 'Extras',
			newVocabTitle: 'Vocabulario nuevo',
			newVocabDescription:
				'Muestra una palabra de la lección a la vez con imagen grande, texto en español y audio.',
			speakDescription:
				'Habla la respuesta en inglés usando imagen, traducción o frase incompleta.',
			questionsTitle: 'Preguntas',
			questionsDescription:
				'Crea 4 preguntas y respuestas de la vida real de la lección de esta semana y márcalas cuando las uses.',
			conversationsTitle: 'Conversaciones',
			conversationsDescription:
				'Practica frases asignadas de la lección y repítelas para ganar 50 puntos cada semana.',
		},
		pt: {
			memorizeVocabulary: 'Memorize vocabulário',
			practicePatterns: 'Pratique os padrões 1 e 2',
			usePatterns: 'Use os padrões',
			extras: 'Extras',
			newVocabTitle: 'Vocabulário novo',
			newVocabDescription:
				'Mostre uma palavra da lição por vez com imagem grande, texto em espanhol e áudio.',
			speakDescription:
				'Fale a resposta em inglês usando imagem, tradução ou frase incompleta.',
			questionsTitle: 'Perguntas',
			questionsDescription:
				'Monte 4 perguntas e respostas da vida real a partir da lição desta semana e marque cada uma quando a usar.',
			conversationsTitle: 'Conversas',
			conversationsDescription:
				'Pratique frases atribuídas da lição e repita-as para ganhar 50 pontos por semana.',
		},
		sw: {
			memorizeVocabulary: 'Kariri msamiati',
			practicePatterns: 'Fanya mazoezi ya Pattern 1 na 2',
			usePatterns: 'Tumia pattern',
			extras: 'Zaidi',
			newVocabTitle: 'Msamiati mpya',
			newVocabDescription:
				'Onyesha neno moja la somo kwa wakati mmoja na picha kubwa, maandishi ya Kihispania, na sauti.',
			speakDescription:
				'Sema jibu la Kiingereza ukitumia picha, tafsiri, au kishazi chenye pengo.',
			questionsTitle: 'Maswali',
			questionsDescription:
				'Tengeneza maswali na majibu 4 ya maisha halisi kutoka somo la wiki hii, kisha weka alama unapoyatumia.',
			conversationsTitle: 'Mazungumzo',
			conversationsDescription:
				'Fanya mazoezi ya vishazi vya somo na uvirudie ili kupata pointi 50 kila wiki.',
		},
		chk: {
			memorizeVocabulary: 'Chemeni kapas',
			practicePatterns: 'Practice Pattern 1 me 2',
			usePatterns: 'Aea ngeni pattern',
			extras: 'Ekkoch',
			newVocabTitle: 'Kapas mi foun',
			newVocabDescription:
				'Pwisin noun lesson emon ew fansoun me ew fansoun ngeni pichcha watte, kapasin Spanish, me audio.',
			speakDescription:
				'Fos ewe answer non Merika seni pichcha, translation, ika cloze phrase.',
			questionsTitle: 'Kapas ais',
			questionsDescription:
				'Fori 4 kapas ais me answers fan iten manawom seni lesson non wik kei, iwe check-iir fan ew omw ka angei.',
			conversationsTitle: 'Conversations',
			conversationsDescription:
				'Practice assigned lesson phrases and repeat them to earn 50 points each week.',
		},
		zh: {
			memorizeVocabulary: '记忆词汇',
			practicePatterns: '练习句型 1 和 2',
			usePatterns: '使用句型',
			extras: '更多内容',
			newVocabTitle: '新词汇',
			newVocabDescription:
				'每次显示一个课程单词，配上大图片、西班牙语文字和音频。',
			speakDescription:
				'根据图片、翻译或填空短句，说出英文答案。',
			questionsTitle: '问题练习',
			questionsDescription:
				'根据本周课程编写 4 个真实生活中的问题和答案，并在你使用后逐一勾选。',
			conversationsTitle: '对话',
			conversationsDescription:
				'练习已分配分数的课程短语，重复练习，每周获得 50 分。',
		},
	}
	const homePageCopy = homePageCopyByLanguage[language]
	const { lessons, vocab } = useCurriculum()
	const { user, profile } = useAuth()
	const router = useRouter()
	const [streak, setStreak] = useState<UserStreak | null>(null)
	const selectedCourse = profile?.selected_course ?? null
	const { courseStats } = useCourseProgress({
		lessons,
		vocab,
		user,
		selectedCourse,
	})
	const activeCourse =
		courseStats.find((course) => course.course === selectedCourse) ??
		courseStats.find(
			(course) => course.wordPercent > 0 && course.wordPercent < 100,
		) ??
		courseStats.find((course) => course.wordPercent < 100) ??
		courseStats[courseStats.length - 1]
	const progressCourse = selectedCourse ?? activeCourse?.course ?? null
	const progressLessonCount = progressCourse
		? lessons.filter((lesson) => lesson.course === progressCourse).length
		: lessons.length

	useEffect(() => {
		if (!user) {
			return
		}

		void fetchMyStreak().then((data) => {
			setStreak(data)
		})
	}, [user])

	return (
		<AppShell title={copy.appName} subtitle={copy.tagline}>
			<HomeInstallPrompt />
			<section className="space-y-5">
				<div className="grid grid-cols-2 gap-3">
					<Card
						className="col-span-2 cursor-pointer border-0 bg-gradient-to-r from-lime-600 via-green-600 to-emerald-600 text-white shadow-xl shadow-green-500/30 transition hover:brightness-105"
						onClick={() => router.push('/dictionary')}
					>
						<CardContent className="space-y-3 p-5">
							<div className="flex items-center justify-between gap-2">
								<p className="text-base font-semibold">{copy.progress}</p>
								<Badge
									variant="secondary"
									className="rounded-full bg-white text-lime-700"
								>
									{progressLessonCount} {copy.lesson}
								</Badge>
							</div>
							<p className="text-base text-lime-50">{copy.optionalLogin}</p>
							{user ? (
								<div className="space-y-2">
									<div className="flex items-center justify-between text-sm text-lime-100">
										<span>
											{activeCourse ? activeCourse.course : copy.progress}
										</span>
										<span>
											{activeCourse
												? `${Math.round(activeCourse.wordPercent)}% ${copy.masteredWords.toLowerCase()}`
												: copy.noProgressYet}
										</span>
									</div>
									<Progress
										value={activeCourse?.wordPercent ?? 0}
										className="bg-white/20"
									/>
									<div className="grid grid-cols-2 gap-2 pt-1">
										<div className="rounded-xl bg-white/20 p-3">
											<p className="text-xs font-bold uppercase tracking-wide text-lime-100">
												{copy.currentStreak}
											</p>
											<p className="text-2xl font-black text-white">
												{(user ? streak?.current_streak : 0) ?? 0}{' '}
												{copy.streakDays}
											</p>
										</div>
										<div className="rounded-xl bg-white/20 p-3">
											<p className="text-xs font-bold uppercase tracking-wide text-lime-100">
												{copy.longestStreak}
											</p>
											<p className="text-2xl font-black text-white">
												{(user ? streak?.longest_streak : 0) ?? 0}{' '}
												{copy.streakDays}
											</p>
										</div>
									</div>
								</div>
							) : (
								<div className="flex flex-wrap gap-2 pt-1">
									<Link
										href="/profile"
										onClick={(event: MouseEvent<HTMLAnchorElement>) => event.stopPropagation()}
									>
										<Button
											size="sm"
											variant="secondary"
											className="bg-white text-lime-700 hover:bg-lime-100"
										>
											{copy.signUp}
										</Button>
									</Link>
									<Link
										href="/profile"
										onClick={(event: MouseEvent<HTMLAnchorElement>) => event.stopPropagation()}
									>
										<Button
											size="sm"
											variant="secondary"
											className="bg-white text-lime-800 hover:bg-lime-100"
										>
											{copy.signIn}
										</Button>
									</Link>
								</div>
							)}
						</CardContent>
					</Card>
				</div>

				<div className="space-y-3">
					<ActivitySectionHeader
						section="B"
						title={homePageCopy.memorizeVocabulary}
						accent="green"
					/>
					<div className="grid grid-cols-2 gap-3">
						<GameCard
							title={homePageCopy.newVocabTitle}
							description={homePageCopy.newVocabDescription}
							href="/new-vocab"
							tone="blue"
							cta={copy.play}
						/>
						<GameCard
							title={copy.flashcards}
							description={copy.homeFlashcardsDesc}
							href="/flashcards"
							tone="cyan"
							cta={copy.play}
						/>
						<GameCard
							title={copy.hearing}
							description={copy.homeHearingDesc}
							href="/hearing"
							tone="yellow"
							cta={copy.play}
						/>
						<GameCard
							title={copy.speak}
							description={homePageCopy.speakDescription}
							href="/speak"
							tone="rose"
							cta={copy.play}
						/>
						<GameCard
							title={copy.matching}
							description={copy.homeMatchingDesc}
							href="/match"
							tone="teal"
							cta={copy.play}
						/>
					</div>
				</div>

				<div className="space-y-3">
					<ActivitySectionHeader
						sections={[
							{ label: 'C', accent: 'orange' },
							{ label: 'D', accent: 'blue' },
						]}
						title={homePageCopy.practicePatterns}
					/>
					<div className="grid grid-cols-2 gap-3">
						<GameCard
							title={copy.unscramble}
							description={copy.homeUnscrambleDesc}
							href="/unscramble"
							tone="green"
							cta={copy.play}
						/>
						<GameCard
							title={copy.patterns}
							description={copy.homePatternsDesc}
							href="/patterns"
							tone="blue"
							cta={copy.play}
						/>
					</div>
				</div>

				<div className="space-y-3">
					<ActivitySectionHeader
						section="E"
						title={homePageCopy.usePatterns}
						accent="green"
					/>
					<div className="grid grid-cols-2 gap-3">
						<GameCard
							title={homePageCopy.questionsTitle}
							description={homePageCopy.questionsDescription}
							href="/questions"
							tone="yellow"
							cta={copy.play}
						/>
						<GameCard
							title={homePageCopy.conversationsTitle}
							description={homePageCopy.conversationsDescription}
							href="/conversations"
							tone="teal"
							cta={copy.play}
						/>
					</div>
				</div>

				<div className="space-y-3">
					<ActivitySectionHeader title={homePageCopy.extras} />
					<div className="grid grid-cols-2 gap-3">
						<GameCard
							title={copy.alphabet}
							description={copy.homeAlphabetDesc}
							href="/alphabet"
							tone="rose"
							cta={copy.play}
						/>
						<GameCard
							title={copy.numbers}
							description={copy.homeNumbersDesc}
							href="/numbers"
							tone="indigo"
							cta={copy.play}
						/>
						<GameCard
							title={copy.ordinals}
							description={copy.homeOrdinalsDesc}
							href="/ordinals"
							tone="green"
							cta={copy.play}
						/>
						{/* <GameCard
							title={copy.liveQuiz}
							description={copy.homeLiveQuizDesc}
							href="/quiz"
							tone="purple"
							cta={copy.play}
						/> */}

						{/* <Card className="col-span-2 border-0 bg-gradient-to-r from-sky-500 via-cyan-500 to-teal-500 text-white shadow-lg shadow-cyan-500/25">
							<CardContent className="p-5">
								<p className="text-base font-semibold">{copy.curriculum}</p>
								<p className="mt-1 text-base text-white/90">
									{vocab.length} {copy.vocabReady}
								</p>
							</CardContent>
						</Card> */}
					</div>
				</div>
			</section>
		</AppShell>
	)
}
