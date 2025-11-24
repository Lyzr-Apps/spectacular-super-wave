'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { AlertCircle, ChevronRight, RotateCcw, Share2, CheckCircle, XCircle, Zap } from 'lucide-react'

type Screen = 'topic-selection' | 'quiz' | 'results'

interface QuizQuestion {
  id: number
  text: string
  options: string[]
  explanation?: {
    correct_answer: string
    explanation_text: string
    why_correct: string
    why_incorrect: string[]
  }
}

interface QuizSession {
  topic: string
  difficulty: string
  total_questions: number
  questions: QuizQuestion[]
  current_question_index: number
  user_answers: (string | null)[]
  correct_answers: string[]
  score: { correct: number; total: number; percentage: number }
  performance_breakdown: Array<{
    question_id: number
    user_answer: string | null
    correct_answer: string
    is_correct: boolean
    explanation: object
  }>
  performance_insights: {
    total_score: number
    accuracy_percentage: number
    difficulty_performance: string
    strengths: string[]
    areas_for_improvement: string[]
  }
}

const SAMPLE_TOPICS = [
  'World History',
  'Science',
  'Technology',
  'Geography',
  'Literature',
  'Sports',
  'Mathematics',
  'Biology',
]

export default function HomePage() {
  const [screen, setScreen] = useState<Screen>('topic-selection')
  const [topic, setTopic] = useState('')
  const [customTopic, setCustomTopic] = useState('')
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium')
  const [quizLength, setQuizLength] = useState('10')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [quizSession, setQuizSession] = useState<QuizSession | null>(null)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [showFeedback, setShowFeedback] = useState(false)
  const [reviewIncorrect, setReviewIncorrect] = useState(false)

  // Start quiz flow
  const handleStartQuiz = async () => {
    if (!topic && !customTopic) {
      setError('Please select or enter a topic')
      return
    }

    setError('')
    setLoading(true)

    const selectedTopic = customTopic || topic
    const questionCount = parseInt(quizLength)

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Generate exactly ${questionCount} multiple-choice quiz questions about "${selectedTopic}" at ${difficulty} difficulty level.

          Return ONLY a valid JSON object with this structure:
          {
            "action": "quiz_started",
            "topic": "${selectedTopic}",
            "difficulty": "${difficulty}",
            "total_questions": ${questionCount},
            "questions": [
              {
                "id": 1,
                "text": "Question text here?",
                "options": ["Option A", "Option B", "Option C", "Option D"],
                "correct_answer": "Option A"
              }
            ],
            "status": "success"
          }

          Ensure questions are diverse, clear, and appropriately difficult for ${difficulty} level.`,
          agent_id: '69245880eb6b7de42273e846',
        }),
      })

      const data = await response.json()

      if (data.success && data.response?.questions) {
        const questionsData = data.response.questions || []
        const initialAnswers = new Array(questionsData.length).fill(null)
        const correctAnswers = questionsData.map((q: any) => q.correct_answer)

        setQuizSession({
          topic: selectedTopic,
          difficulty,
          total_questions: questionCount,
          questions: questionsData,
          current_question_index: 0,
          user_answers: initialAnswers,
          correct_answers: correctAnswers,
          score: { correct: 0, total: questionCount, percentage: 0 },
          performance_breakdown: [],
          performance_insights: {
            total_score: 0,
            accuracy_percentage: 0,
            difficulty_performance: '',
            strengths: [],
            areas_for_improvement: [],
          },
        })

        setScreen('quiz')
        setSelectedAnswer(null)
        setShowFeedback(false)
      } else {
        setError('Failed to generate quiz questions. Please try again.')
      }
    } catch (err) {
      setError('Error generating quiz. Please try again.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Submit answer flow
  const handleSubmitAnswer = async () => {
    if (!selectedAnswer || !quizSession) return

    setLoading(true)

    const currentQuestion = quizSession.questions[quizSession.current_question_index]
    const isCorrect = selectedAnswer === currentQuestion.options.findIndex(opt => opt === quizSession.correct_answers[quizSession.current_question_index])

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Evaluate this quiz answer:
          Question: "${currentQuestion.text}"
          Question Options: ${currentQuestion.options.join(', ')}
          User's Answer: "${selectedAnswer}"
          Correct Answer: "${quizSession.correct_answers[quizSession.current_question_index]}"

          Return ONLY a valid JSON object with this structure:
          {
            "action": "answer_evaluated",
            "user_answer": "${selectedAnswer}",
            "correct_answer": "${quizSession.correct_answers[quizSession.current_question_index]}",
            "is_correct": ${isCorrect},
            "explanation": {
              "explanation_text": "Brief explanation",
              "why_correct": "Why the correct answer is right",
              "why_incorrect": ["Why option 1 is wrong", "Why option 2 is wrong", "Why option 3 is wrong"]
            },
            "status": "success"
          }`,
          agent_id: '69245880eb6b7de42273e846',
        }),
      })

      const data = await response.json()

      // Update quiz session with answer
      const newUserAnswers = [...quizSession.user_answers]
      newUserAnswers[quizSession.current_question_index] = selectedAnswer

      const newCorrect = quizSession.score.correct + (isCorrect ? 1 : 0)
      const newPercentage = Math.round((newCorrect / quizSession.total_questions) * 100)

      setQuizSession({
        ...quizSession,
        user_answers: newUserAnswers,
        score: {
          correct: newCorrect,
          total: quizSession.total_questions,
          percentage: newPercentage,
        },
        performance_breakdown: [
          ...quizSession.performance_breakdown,
          {
            question_id: currentQuestion.id,
            user_answer: selectedAnswer,
            correct_answer: quizSession.correct_answers[quizSession.current_question_index],
            is_correct: isCorrect,
            explanation: data.response?.explanation || {},
          },
        ],
      })

      setShowFeedback(true)
    } catch (err) {
      setError('Error evaluating answer. Please try again.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Next question
  const handleNextQuestion = () => {
    if (!quizSession) return

    if (quizSession.current_question_index < quizSession.questions.length - 1) {
      setQuizSession({
        ...quizSession,
        current_question_index: quizSession.current_question_index + 1,
      })
      setSelectedAnswer(null)
      setShowFeedback(false)
    } else {
      // Quiz complete
      finishQuiz()
    }
  }

  // Finish quiz
  const finishQuiz = async () => {
    if (!quizSession) return

    setLoading(true)

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Generate a performance summary for a quiz on "${quizSession.topic}" at ${quizSession.difficulty} difficulty.
          Score: ${quizSession.score.correct}/${quizSession.total_questions} (${quizSession.score.percentage}%)

          Return ONLY a valid JSON object with this structure:
          {
            "action": "quiz_completed",
            "final_score": {
              "correct": ${quizSession.score.correct},
              "total": ${quizSession.total_questions},
              "percentage": ${quizSession.score.percentage}
            },
            "performance_breakdown": [],
            "performance_insights": {
              "total_score": ${quizSession.score.percentage},
              "accuracy_percentage": ${quizSession.score.percentage},
              "difficulty_performance": "Good performance on ${quizSession.difficulty} difficulty questions",
              "strengths": ["Strength 1", "Strength 2"],
              "areas_for_improvement": ["Area 1", "Area 2"]
            },
            "status": "success"
          }`,
          agent_id: '69245880eb6b7de42273e846',
        }),
      })

      const data = await response.json()

      setQuizSession({
        ...quizSession,
        performance_insights: data.response?.performance_insights || quizSession.performance_insights,
      })

      setScreen('results')
    } catch (err) {
      setError('Error generating results. Please try again.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Reset to topic selection
  const handleRestart = () => {
    setScreen('topic-selection')
    setTopic('')
    setCustomTopic('')
    setDifficulty('Medium')
    setQuizLength('10')
    setSelectedAnswer(null)
    setShowFeedback(false)
    setReviewIncorrect(false)
    setQuizSession(null)
    setError('')
  }

  // Topic Selection Screen
  if (screen === 'topic-selection') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="mb-12 text-center">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Zap className="w-8 h-8 text-purple-600" />
              <h1 className="text-4xl font-bold text-gray-900">QuizMaster</h1>
            </div>
            <p className="text-gray-600">Test your knowledge across any topic</p>
          </div>

          {/* Main Card */}
          <Card className="shadow-lg border-0">
            <CardHeader className="bg-gradient-to-r from-purple-50 to-blue-50 border-b">
              <CardTitle>Start Your Quiz</CardTitle>
              <CardDescription>Customize your learning experience</CardDescription>
            </CardHeader>
            <CardContent className="pt-8">
              {/* Topic Selection */}
              <div className="mb-8">
                <label className="block text-sm font-semibold text-gray-700 mb-3">
                  Select or Enter Topic
                </label>
                <div className="space-y-3">
                  <Select value={topic} onValueChange={setTopic}>
                    <SelectTrigger className="w-full h-11">
                      <SelectValue placeholder="Choose from popular topics" />
                    </SelectTrigger>
                    <SelectContent>
                      {SAMPLE_TOPICS.map(t => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-gray-300"></div>
                    <span className="text-xs text-gray-500 font-medium">OR</span>
                    <div className="flex-1 h-px bg-gray-300"></div>
                  </div>

                  <Input
                    placeholder="Enter a custom topic..."
                    value={customTopic}
                    onChange={e => setCustomTopic(e.target.value)}
                    className="h-11"
                  />
                </div>
              </div>

              {/* Difficulty Selection */}
              <div className="mb-8">
                <label className="block text-sm font-semibold text-gray-700 mb-3">
                  Choose Difficulty
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {(['Easy', 'Medium', 'Hard'] as const).map(level => (
                    <button
                      key={level}
                      onClick={() => setDifficulty(level)}
                      className={`py-3 px-4 rounded-lg font-medium transition-all ${
                        difficulty === level
                          ? 'bg-purple-600 text-white shadow-md'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quiz Length */}
              <div className="mb-8">
                <label className="block text-sm font-semibold text-gray-700 mb-3">
                  Number of Questions: {quizLength}
                </label>
                <div className="flex items-center gap-4">
                  {['5', '10', '15', '20'].map(num => (
                    <button
                      key={num}
                      onClick={() => setQuizLength(num)}
                      className={`py-2 px-4 rounded-lg font-medium transition-all ${
                        quizLength === num
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="mb-6 flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <p className="text-red-700 text-sm">{error}</p>
                </div>
              )}

              {/* Start Button */}
              <Button
                onClick={handleStartQuiz}
                disabled={loading}
                className="w-full h-12 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold hover:shadow-lg"
              >
                {loading ? 'Generating Quiz...' : 'Start Quiz'}
                <ChevronRight className="w-5 h-5 ml-2" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Quiz Interface Screen
  if (screen === 'quiz' && quizSession) {
    const currentQuestion = quizSession.questions[quizSession.current_question_index]
    const userAnswerIndex = selectedAnswer ? quizSession.questions[quizSession.current_question_index].options.indexOf(selectedAnswer) : -1
    const correctAnswerIndex = quizSession.correct_answers[quizSession.current_question_index]
      ? quizSession.questions[quizSession.current_question_index].options.indexOf(
          quizSession.correct_answers[quizSession.current_question_index],
        )
      : -1
    const progressPercentage = ((quizSession.current_question_index + 1) / quizSession.total_questions) * 100

    // Filter questions if reviewing incorrect only
    const displayQuestions = reviewIncorrect
      ? quizSession.questions.filter((_, idx) => !quizSession.performance_breakdown[idx]?.is_correct)
      : quizSession.questions

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
        <div className="max-w-3xl mx-auto">
          {/* Header with Progress */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{quizSession.topic}</h2>
                <p className="text-sm text-gray-600">Question {quizSession.current_question_index + 1} of {quizSession.total_questions}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-700">Score</p>
                <p className="text-2xl font-bold text-purple-600">{quizSession.score.correct}/{quizSession.total_questions}</p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-600 to-blue-600 transition-all duration-500"
                style={{ width: `${progressPercentage}%` }}
              ></div>
            </div>
          </div>

          {/* Question Card */}
          <Card className="shadow-lg border-0 mb-8">
            <CardContent className="pt-8">
              <p className="text-lg font-semibold text-gray-900 mb-8">{currentQuestion.text}</p>

              {/* Answer Options */}
              <div className="space-y-3 mb-8">
                {currentQuestion.options.map((option, index) => {
                  const optionLetter = String.fromCharCode(65 + index) // A, B, C, D
                  const isSelected = userAnswerIndex === index
                  const isCorrectOption = correctAnswerIndex === index
                  const shouldShowCorrect = showFeedback && isCorrectOption
                  const shouldShowIncorrect = showFeedback && isSelected && !isCorrectOption

                  return (
                    <button
                      key={index}
                      onClick={() => !showFeedback && setSelectedAnswer(option)}
                      disabled={showFeedback}
                      className={`w-full p-4 rounded-lg font-medium text-left transition-all ${
                        shouldShowCorrect
                          ? 'bg-green-100 border-2 border-green-500 text-green-900'
                          : shouldShowIncorrect
                            ? 'bg-red-100 border-2 border-red-500 text-red-900'
                            : isSelected
                              ? 'bg-purple-100 border-2 border-purple-600 text-gray-900'
                              : 'bg-gray-100 border-2 border-gray-200 text-gray-900 hover:border-purple-300'
                      } ${showFeedback ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-lg">{optionLetter}.</span>
                        <span>{option}</span>
                        {shouldShowCorrect && <CheckCircle className="w-5 h-5 ml-auto" />}
                        {shouldShowIncorrect && <XCircle className="w-5 h-5 ml-auto" />}
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Feedback Panel */}
              {showFeedback && quizSession.performance_breakdown[quizSession.current_question_index] && (
                <div
                  className={`p-6 rounded-lg mb-8 ${
                    quizSession.performance_breakdown[quizSession.current_question_index].is_correct
                      ? 'bg-green-50 border-l-4 border-green-500'
                      : 'bg-blue-50 border-l-4 border-blue-500'
                  }`}
                >
                  <p className="text-sm font-semibold text-gray-700 mb-3">
                    {quizSession.performance_breakdown[quizSession.current_question_index].is_correct
                      ? 'Correct!'
                      : 'Explanation'}
                  </p>
                  <p className="text-gray-800 text-sm leading-relaxed">
                    {quizSession.performance_breakdown[quizSession.current_question_index].explanation?.explanation_text ||
                      (quizSession.performance_breakdown[quizSession.current_question_index].is_correct
                        ? 'You selected the correct answer!'
                        : 'This was not the correct answer. Review the explanation above.')}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                {!showFeedback ? (
                  <Button
                    onClick={handleSubmitAnswer}
                    disabled={!selectedAnswer || loading}
                    className="flex-1 h-11 bg-purple-600 hover:bg-purple-700 text-white font-semibold"
                  >
                    {loading ? 'Evaluating...' : 'Submit Answer'}
                  </Button>
                ) : (
                  <Button
                    onClick={handleNextQuestion}
                    className="flex-1 h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    {quizSession.current_question_index === quizSession.total_questions - 1 ? 'Finish Quiz' : 'Next Question'}
                    <ChevronRight className="w-5 h-5 ml-2" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Error Message */}
          {error && (
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-red-700 text-sm">{error}</p>
                <Button
                  onClick={() => setError('')}
                  variant="outline"
                  className="mt-2 h-8 text-xs"
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Results Screen
  if (screen === 'results' && quizSession) {
    const scorePercentage = quizSession.score.percentage
    const isExcellent = scorePercentage >= 80
    const isGood = scorePercentage >= 60 && scorePercentage < 80
    const needsImprovement = scorePercentage < 60

    const incorrectCount = quizSession.performance_breakdown.filter(p => !p.is_correct).length

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
        <div className="max-w-3xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Zap className="w-8 h-8 text-purple-600" />
              <h1 className="text-3xl font-bold text-gray-900">Quiz Complete!</h1>
            </div>
            <p className="text-gray-600">{quizSession.topic} - {quizSession.difficulty} Difficulty</p>
          </div>

          {/* Score Card */}
          <Card className="shadow-lg border-0 mb-8">
            <CardContent className="pt-12 pb-12">
              <div className="text-center">
                {/* Circular Score Display */}
                <div className="mx-auto w-32 h-32 rounded-full bg-gradient-to-br from-purple-100 to-blue-100 flex items-center justify-center mb-6 relative">
                  <div className="text-center">
                    <p className="text-4xl font-bold text-purple-600">{scorePercentage}%</p>
                    <p className="text-xs text-gray-600 mt-1">{quizSession.score.correct} correct</p>
                  </div>
                </div>

                {/* Performance Message */}
                <p
                  className={`text-xl font-semibold mb-6 ${
                    isExcellent ? 'text-green-600' : isGood ? 'text-blue-600' : 'text-orange-600'
                  }`}
                >
                  {isExcellent && 'Excellent Performance!'}
                  {isGood && 'Good Job!'}
                  {needsImprovement && 'Keep Practicing!'}
                </p>

                {/* Score Breakdown */}
                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-green-50 p-4 rounded-lg">
                    <p className="text-gray-600 text-sm font-medium">Correct Answers</p>
                    <p className="text-2xl font-bold text-green-600">{quizSession.score.correct}</p>
                  </div>
                  <div className="bg-red-50 p-4 rounded-lg">
                    <p className="text-gray-600 text-sm font-medium">Incorrect Answers</p>
                    <p className="text-2xl font-bold text-red-600">{incorrectCount}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Performance Insights */}
          {quizSession.performance_insights.strengths.length > 0 && (
            <Card className="shadow-lg border-0 mb-8">
              <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 border-b">
                <CardTitle className="text-lg">Your Strengths</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <ul className="space-y-2">
                  {quizSession.performance_insights.strengths.map((strength, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-700">{strength}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Areas for Improvement */}
          {quizSession.performance_insights.areas_for_improvement.length > 0 && (
            <Card className="shadow-lg border-0 mb-8">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-cyan-50 border-b">
                <CardTitle className="text-lg">Areas for Improvement</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <ul className="space-y-2">
                  {quizSession.performance_insights.areas_for_improvement.map((area, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-700">{area}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Question Breakdown */}
          {incorrectCount > 0 && (
            <Card className="shadow-lg border-0 mb-8">
              <CardHeader className="bg-gradient-to-r from-amber-50 to-orange-50 border-b">
                <CardTitle className="text-lg">Review Incorrect Answers ({incorrectCount})</CardTitle>
                <CardDescription>Learn from your mistakes</CardDescription>
              </CardHeader>
              <CardContent className="pt-6 space-y-4 max-h-96 overflow-y-auto">
                {quizSession.performance_breakdown
                  .filter(p => !p.is_correct)
                  .map((item, idx) => {
                    const question = quizSession.questions.find(q => q.id === item.question_id)
                    return (
                      <div key={idx} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="font-semibold text-gray-900 mb-3">{question?.text}</p>
                        <div className="space-y-2 text-sm">
                          <p className="text-red-700">
                            Your answer: <span className="font-medium">{item.user_answer}</span>
                          </p>
                          <p className="text-green-700">
                            Correct answer: <span className="font-medium">{item.correct_answer}</span>
                          </p>
                        </div>
                      </div>
                    )
                  })}
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-4 mb-8">
            <Button
              onClick={handleRestart}
              className="h-11 bg-purple-600 hover:bg-purple-700 text-white font-semibold"
            >
              <RotateCcw className="w-5 h-5 mr-2" />
              New Quiz
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="h-11 font-semibold">
                  <Share2 className="w-5 h-5 mr-2" />
                  Share
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogTitle>Share Your Results</AlertDialogTitle>
                <AlertDialogDescription>
                  I just scored {scorePercentage}% on the {quizSession.topic} quiz on QuizMaster! Try it out.
                </AlertDialogDescription>
                <div className="flex gap-2">
                  <AlertDialogCancel>Close</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `I just scored ${scorePercentage}% on the ${quizSession.topic} quiz on QuizMaster!`,
                      )
                    }}
                  >
                    Copy
                  </AlertDialogAction>
                </div>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          {/* Error Message */}
          {error && (
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}
        </div>
      </div>
    )
  }

  return null
}
