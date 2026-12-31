// All words, Russian and English
let L = 0; export const lang = () => L ? 'en' : 'ru', setLang = l => { L = l === 'en' ? 1 : 0; };
export const pick = a => a[L];
const T = {
  title: ['Плюх', 'Ploop'], ask: ['До скольки досчитаешь?', 'How far can you count?'], play: ['Играть', 'Play'], make: ['Собери', 'Make'], from: ['дальше', 'next is'], record: ['Твой рекорд', 'Your record'], settings: ['Настройки', 'Settings'], home: ['Домой', 'Home'], hint: ['Подсказка', 'Hint'], lives: ['жизни', 'lives'],
  over: ['Жизни кончились', 'Out of lives'], fresh: ['Новый рекорд!', 'A new record!'], counted: ['Ты досчитал до', 'You counted up to'], go: ['Продолжить с', 'Go on from'], help: ['С подсказкой', 'With a hint'], brag: ['Похвастаться', 'Brag about it'], copied: ['Скопировано, отправь другу', 'Copied, send it to a friend'],
  late: ['Время вышло', 'Time is up'], clock: ['Теперь следи за временем', 'Mind the clock from now on'], twice: ['Собери 2 раза', 'Make it twice'], again: ['И ещё раз', 'Once more'], split: ['Не подходит? Нажми, и капля рассыплется', 'Does not fit? Tap it and it falls apart'], three: ['Можно и втроём', 'Three can make it too'], nohint: ['Подсказки кончились', 'No hints left'], gift: ['+1 жизнь и подсказка', '+1 life and a hint'], gift1: ['+1 подсказка', '+1 hint'],
  music: ['Музыка', 'Music'], fx: ['Звуки', 'Sounds'], buzz: ['Вибрация', 'Vibration'], timer: ['Игра на время', 'Play against the clock'], lang: ['Язык', 'Language'], share: ['Поделиться игрой', 'Share the game'], wipe: ['Стереть прогресс', 'Erase progress'], sure: ['Точно стереть? Нажми ещё раз', 'Really erase? Tap once more'], done: ['Готово', 'Done'],
  rest: ['Двадцать минут', 'Twenty minutes'], restText: ['Дай голове отдохнуть. Твоё число никуда не денется.', 'Give your head a rest. Your number will wait for you.'], more: ['Поиграю ещё', 'Keep playing'], paused: ['Пауза', 'Paused'], on: ['Продолжить', 'Continue'],
  old: ['Этот браузер не умеет рисовать воду. Открой игру в свежем Chrome или Safari', 'This browser cannot draw the water. Open the game in a recent Chrome or Safari'],
};
export const t = k => T[k][L];
const word = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? few : many;
export const many = (sum, n) => L ? `${sum} is more than ${n}` : `${sum} больше, чем ${n}`;
export const until = (n, ten) => L ? `${n} to go until ${ten}` : `до ${ten} осталось ${n}`;
export const streak = n => L ? `${n} in a row` : `${n} подряд`;
export const inRow = (n, best) => L ? `Numbers this time: ${n}, your best: ${best}` : `Чисел за раз: ${n}, лучший раз: ${best}`;
export const days = n => L ? `${n} days in a row` : `${n} ${word(n, 'день', 'дня', 'дней')} подряд`;
export const todayDid = n => L ? `today +${n}` : `сегодня +${n}`;
export const bragText = n => L ? `I counted up to ${n} in Ploop. How far can you get?` : `Я досчитал до ${n} в игре «Плюх». А ты до скольки?`;
export const PRAISE = [['Плюх!', 'Ploop!'], ['Сочно!', 'Juicy!'], ['Красиво!', 'Lovely!'], ['Ловко!', 'Neat!'], ['Вот это счёт!', 'What a count!']];
