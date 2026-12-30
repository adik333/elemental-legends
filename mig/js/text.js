// Every word of the game, in two languages
const T = {
  title: ['Миг', 'Mig'], sub: ['Мир остановился.\nОстался один Миг.', 'The world has stopped.\nOne moment is left.'], drag: ['Веди пальцем', 'Drag your finger'],
  play: ['Играть', 'Play'], next: ['Дальше', 'Next'], again: ['Ещё раз', 'Again'], map: ['Город', 'Town'], back: ['Назад', 'Back'], resume: ['Продолжить', 'Continue'],
  rewind: ['Держи, чтобы отмотать время', 'Hold to wind time back'], restart: ['Сначала', 'Start over'], hint: ['Показать, как пройти', 'Show me how'],
  settings: ['Настройки', 'Settings'], music: ['Музыка', 'Music'], fx: ['Звуки', 'Sounds'], buzz: ['Вибрация', 'Vibration'], lift: ['Свет выше пальца', 'Light above the finger'], lang: ['Язык', 'Language'], share: ['Поделиться игрой', 'Share the game'], wipe: ['Стереть всё пройденное', 'Erase all progress'], sure: ['Точно стереть?', 'Really erase?'], done: ['Готово', 'Done'],
  time: ['время', 'time'], best: ['рекорд', 'best'], record: ['Новый рекорд', 'New best'], clean: ['Без отмотки', 'No rewinds'], sec: ['с', 's'], m: ['м', 'm'],
  climb: ['Лавина', 'Avalanche'], climbInfo: ['Всё вокруг падает, а снизу поднимается тьма. Лезь вверх, пока можешь.', 'Everything is falling and the dark is rising. Climb while you can.'], day: ['Лавина дня', 'Daily climb'], dayInfo: ['Сегодня у всех одна и та же.', 'The same for everyone today.'], free: ['Свободная', 'Free climb'], over: ['Тьма догнала', 'The dark caught up'],
  copy: ['Скопировать результат', 'Copy result'], copied: ['Скопировано', 'Copied'], share: ['Миг, лавина дня {d}: {m} м. Обгонишь?', 'Mig, daily climb {d}: {m} m. Can you beat it?'],
  locked: ['Сначала пройди те, что раньше', 'Finish the earlier ones first'], climbLocked: ['Лавина откроется после уровня 1-5', 'Avalanche opens after level 1-5'], watching: ['Смотри, как это делается. Коснись, чтобы попробовать самому.', 'Watch how it is done. Touch to try it yourself.'], nogl: ['Этому браузеру не хватает WebGL 2. Обнови его или открой игру в другом.', 'This browser has no WebGL 2. Update it or open the game in another one.'],
  ch: [['Крыши', 'The roofs'], ['Сад', 'The garden'], ['Зимняя гавань', 'The winter harbour'], ['Улица зеркал', 'The street of mirrors'], ['Часовая башня', 'The clock tower']],
};
export const STORY = [
  { a: ['Ровно в полдень город замер. Птицы повисли над трубами, бельё застыло на ветру. Не остановился только один Миг.', 'At noon sharp the town stood still. Birds hung over the chimneys, washing froze in the wind. Only one moment did not stop: Mig.'], b: ['Трубочист наконец чихнул. Он собирался очень долго.', 'The chimney sweep sneezed at last. He had been about to for a very long time.'] },
  { a: ['В саду качели остановились в самой верхней точке. Девочка на них всё ещё смеётся, только беззвучно.', 'In the garden a swing has stopped at its highest point. The girl on it is still laughing, without a sound.'], b: ['Качели пошли вниз. Смех догнал девочку и полетел над садом.', 'The swing came down. The laugh caught up with the girl and flew over the garden.'] },
  { a: ['В гавани с утра провожали корабль. Платки подняты, чайки висят, волна никак не коснётся причала.', 'In the harbour they were seeing off a ship. Handkerchiefs are raised, gulls hang, a wave cannot reach the pier.'], b: ['Волна дошла до берега. Корабль поднял парус, но почему-то не отплыл. Он чего-то ждёт.', 'The wave reached the shore. The ship raised its sail, yet did not leave. It is waiting for something.'] },
  { a: ['В здешних зеркалах живёт второй свет. Он повторяет за тобой всё наоборот. И кое-кто здесь спит. Лучше не будить.', 'A second light lives in the mirrors here. It copies you the other way round. And somebody is asleep. Better not wake them.'], b: ['Музыканты доиграли такт. Никто так и не заметил, что пауза длилась вечность.', 'The players finished the bar. Nobody noticed that the pause had lasted for ever.'] },
  { a: ['У больших часов сидит мальчик и держит стрелку обеими руками. Корабль увозит его папу. Мальчик попросил: пусть этот миг не кончается.', 'By the great clock sits a boy, holding the hand with both of his. The ship is taking his father away. Let this moment never end, he asked.'], b: ['«Но ты ведь пройдёшь», — сказал мальчик. «Пройду, — ответил Миг. — Зато придёт следующий». Мальчик разжал руки. Часы показали двенадцать ноль одну. Корабль ушёл. А весной вернулся.', '"But you will pass," said the boy. "I will," said Mig. "And the next one will come." The boy let go. The clock showed one past twelve. The ship sailed away. And in the spring it came back.'] },
];
export const TIPS = {
  '1-1': ['Веди пальцем. Под ним идёт время', 'Drag. Time flows under your finger'],
  '1-2': ['Живёт только то, чьё сердце в круге', 'Only hearts inside the circle beat'],
  '1-3': ['Свети сверху, и лист под ногами уснёт', 'Light from above and the leaf underfoot sleeps'],
  '1-4': ['Свети пониже, чтобы не разбудить камни', 'Keep the light low and let the stones sleep'],
  '1-5': ['Коснись вдали: Миг постоит, а камень упадёт', 'Touch far away: Mig waits, the stone falls'],
  '1-8': ['Спящая пила не ранит', 'A sleeping saw does not cut'],
  '2-1': ['Накрой светом и цветок, и Мига', 'Cover both the flower and Mig'],
  '2-4': ['Стрела может и покатать', 'An arrow can give you a ride'],
  '3-1': ['Лёд тает, только пока на него светят', 'Ice melts only while it is lit'],
  '3-3': ['Кто вне света, тому взрыв не страшен', 'Whoever is out of the light is safe from the blast'],
  '4-1': ['Второй свет повторяет твой', 'The second light mirrors yours'],
  '4-2': ['Тень проснётся от света и побежит за тобой', 'Light wakes the shadow and it runs for you'],
  '5-1': ['Здесь время идёт назад', 'Here time runs backwards'],
  '5-4': ['Песочные часы переворачивают время', 'The hourglass turns time round'],
  '5-6': ['Колокол будит всех сразу', 'The bell wakes everything at once'],
};
let L = 0; export const setLang = l => { L = l === 'en' ? 1 : 0; }; export const lang = () => L ? 'en' : 'ru';
export const pick = p => p ? p[L] : ''; export const t = k => pick(T[k]) || k; export const chapter = i => pick(T.ch[i]);
