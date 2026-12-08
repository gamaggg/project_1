import { notFound } from 'next/navigation'
import { WeekPreview } from './WeekPreview'

// «Неделя в городе» на настоящих данных Батуми за 30.11–06.12.2026 (снимок ответа базы с новым ключом `more`),
// без входа и без миграции: /week-preview. Только для разработки.
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <WeekPreview />
}
