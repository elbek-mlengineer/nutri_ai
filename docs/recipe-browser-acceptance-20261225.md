# Nutri AI — saytning yakuniy brauzer tekshiruvi

2026-12-25. Mahalliy ishlayotgan sayt, API va ma’lumotlar bazasida sinov o‘tkazildi.

## Natijalar

| Tekshiruv | Natija |
|---|---|
| Dashboard taom kartochkalari va rasmlari | 162/162 |
| Retsept sahifasi asosiy rasmi | 162/162 |
| O‘zbekcha retsept matni, masalliqlari va yozuvlari | 162/162 |
| Ruscha retsept matni, masalliqlari va yozuvlari | 162/162 |
| Inglizcha retsept matni, masalliqlari va yozuvlari | 162/162 |
| Jami til tekshiruvlari | 486/486 |
| Mos suratlarning manba/litsenziyasi va AI tasviri belgilari | 162/162 |
| JavaScript va HTTP xatolari | 0 |
| 390px mobil bosh va taom tafsiloti | Gorizontal sig‘ish to‘g‘ri |
| Matching / serving scaler unit testlari | 10/10 |
| Web va database TypeScript typecheck | Muvaffaqiyatli |
| To‘liq/qisman moslik: haqiqiy API | 16/16 |

Rasmlar birinchi to‘liq brauzer siklida DOM naturalWidth orqali tekshirildi. Toshkent to‘y palovi, biryani, qovurma lag‘mon, Tom Yam va burrito sahifalari alohida vizual ko‘rildi. Ikkinchi siklda 162 ta taomning har biri uch tilda haqiqiy API ma’lumotlariga taqqoslandi; takroriy rasm yuklash bu matn sinovida o‘chirildi.

## Tuzatilgan holatlar

- Registrda 120 ta mahsulot bor edi. Faqat qo‘lda tanlash uchun 5 ta zarur masalliq qo‘shildi: tozalangan kolbasa ichagi, jelatin, guruch sirkasi, qabartma, iste’mol sodasi. Hozir 125 ta. Avvalgi 120 ta identifikator va AI detector klasslari o‘zgarmagan.
- 7 ta retseptga 9 ta zarur masalliq bog‘lanishi qo‘shildi: Hasip (ichak, yetarlicha); Toshkent salati (15 ml yog‘); Panna Kotta (8 g jelatin); Filadelfiya rollari (45 ml guruch sirkasi, 1 osh qoshiq shakar, 0,5 choy qoshiq tuz); Amerika pankeyklari (2 choy qoshiq qabartma); bananli keks (1,5 choy qoshiq qabartma); Medovik (1 choy qoshiq soda). Uch qadamdagi "qo‘shimcha masalliq" izohi olib tashlandi, chunki masalliq endi ro‘yxatda bor.
- Retsept sahifasining 20 ta doimiy yozuvi har uch tilda lokalizatsiya qilindi: Ortga, oshxona turi, baholar, masalliqlar soni, taxminiy vaqt, porsiya boshqaruvi va o‘lchov birliklari.
- Ma’lumotlar bazasida avval rollback bilan sinov qilindi. So‘ng aniq 9 ta bog‘lanish xavfsiz tranzaksiyada qo‘shildi. 166 ta mavjud retsept yozuvi, eski masalliq IDlari va boshqa retsept ma’lumotlari saqlandi. JSON va seed manba fayllari sinxron.

## Amaliy qidiruv

5 ta yangi masalliqning barchasi brauzerdagi qidiruv orqali topilib, tanlandi. Amerika pankeyklari: qabartmasiz 7/8 va "Missing: Baking powder"; qabartma qo‘shilganda Full match. 16 ta HTTP regressiyadan 7 tasi barcha masalliqlar bilan FULL, 9 tasi bittasi yetishmaganda PARTIAL.

## Sinov chegarasi

Brauzer testlari yangi izolyatsiyalangan test profilida o‘tkazildi: faqat shaxsiy auth/session endpointlari fixture bilan almashtirildi, retsept/masalliqlar/qidiruv javoblari real lokal serverdan olindi. Telegram/Google orqali haqiqiy kirish, shaxsiy akkaunt operatsiyalari, taomni fizik pishirish va ML modelini qayta o‘qitish ushbu sinov doirasiga kirmaydi. Hech qanday haqiqiy foydalanuvchi ma’lumoti yoki model klassi o‘zgartirilmadi.

Avvalgi retsept/rasm auditida qayd etilgan masalliq registri bo‘shliqlari ushbu follow-up tekshiruvda tuzatildi.
