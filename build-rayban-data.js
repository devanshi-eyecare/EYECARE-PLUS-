const fs = require('fs');

const rawCsv = `product-image-photo src,plp-hover-image src,,product-item-link,Price
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940b__686187__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940b__686187__p21__shad__fr.png,,Wayfarer Puffer Crystal Edition,19590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940b__686485__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940b__686485__p21__shad__fr.png,,Wayfarer Puffer Crystal Edition,19590.01
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_30__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_30__p21__shad__fr.png,,WAYFARER PUFFER,19590.02
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_55__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_55__p21__shad__fr.png,,WAYFARER PUFFER,19590.03
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_6q__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_6q__p21__shad__fr.png,,WAYFARER PUFFER,19590.04
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_7j__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_7j__p21__shad__fr.png,,WAYFARER PUFFER,19590.05
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_8n__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940__601_8n__p21__shad__fr.png,,WAYFARER PUFFER,15190
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940b__68647j__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4940b__68647j__p21__shad__fr.png,,WAYFARER PUFFER,21190
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2198__901_53__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2198__901_53__p21__shad__fr.png,,BILL,12790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2198__901_56__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2198__901_56__p21__shad__fr.png,,BILL,12790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2198__901_r6__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2198__901_r6__p21__shad__fr.png,,BILL,12790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3025__004_r5__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3025__004_r5__p21__shad__fr.png,,AVIATOR LARGE METAL,12790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3925__004_56__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3925__004_56__p21__shad__fr.png,,AVIATOR MAX,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3925__004_r6__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3925__004_r6__p21__shad__fr.png,,AVIATOR MAX,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4013__68901z__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4013__68901z__p21__shad__fr.png,,Ray-Ban Meta Headliner - GEN 2,45700
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4014__6778m4__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4014__6778m4__p21__shad__fr.png,,Ray-Ban Meta Skyler - GEN 2,45700
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb8329m__f1402k__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb8329m__f1402k__p21__shad__fr.png,,Metal Unisex Sunglass,21110
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rbr0502sm__f7064l__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rbr0502sm__f7064l__p21__shad__fr.png,,CHARLES LECLERC DRIVER SPECIAL EDITION 2026 - SCUDERIA FERRARI COLLECTION,19290
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9085s__7221v0__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9085s__7221v0__p21__shad__fr.png,,Injected Unisex Sunglass,6650
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9085s__7222u0__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9085s__7222u0__p21__shad__fr.png,,Injected Unisex Sunglass,6650
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9140s__721280__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9140s__721280__p21__shad__fr.png,,Acetate Unisex Sunglass,5990
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9140s__72147e__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9140s__72147e__p21__shad__fr.png,,Acetate Unisex Sunglass,6050
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9140s__721588__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9140s__721588__p21__shad__fr.png,,Acetate Unisex Sunglass,6050
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9141s__7217v0__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9141s__7217v0__p21__shad__fr.png,,Injected Woman Sunglass,4750
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9141s__7218u0__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rj9141s__7218u0__p21__shad__fr.png,,Injected Woman Sunglass,4750
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx5528m__f601__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx5528m__f601__p21__shad__fr.png,,Acetate Unisex Optical Frame,12890
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx5528m__f704__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx5528m__f704__p21__shad__fr.png,,Acetate Unisex Optical Frame,12890
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx6519m__f001__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx6519m__f001__p21__shad__fr.png,,Metal Unisex Optical Frame,12890
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx6519m__f117__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx6519m__f117__p21__shad__fr.png,,Metal Unisex Optical Frame,12890
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx8425m__f002__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx8425m__f002__p21__shad__fr.png,,Metal Unisex Optical Frame,14090
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx8425m__f120__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rx8425m__f120__p21__shad__fr.png,,Metal Unisex Optical Frame,14090
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3819m__f117b1__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3819m__f117b1__p21__shad__fr.png,,Metal Unisex Sunglass,17690
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3927__001_31__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3927__001_31__p21__shad__fr.png,,Metal Unisex Sunglass,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3927__001_4e__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3927__001_4e__p21__shad__fr.png,,Metal Unisex Sunglass,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3927__001_58__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3927__001_58__p21__shad__fr.png,,Metal Unisex Sunglass,13890
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3927__001_af__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3927__001_af__p21__shad__fr.png,,Metal Unisex Sunglass,13890
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3928__001_71__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3928__001_71__p21__shad__fr.png,,Metal Unisex Sunglass,15190
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3928__001_73__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3928__001_73__p21__shad__fr.png,,Metal Unisex Sunglass,15190
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3928__002_81__p21__shad__qt_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3928__002_81__p21__shad__fr.png,,Metal Unisex Sunglass,15370
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_71__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_71__p21__shad__fr.png,,Metal Unisex Sunglass,15190
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_73__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_73__p21__shad__fr.png,,Metal Unisex Sunglass,15190
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_83__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_83__p21__shad__fr.png,,Metal Unisex Sunglass,15370
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_8h__p21__shad__qt_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_8h__p21__shad__fr.png,,Metal Unisex Sunglass,16790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_s2__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__001_s2__p21__shad__fr.png,,Metal Unisex Sunglass,16790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__002_81__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3929__002_81__p21__shad__fr.png,,Metal Unisex Sunglass,15370
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3931__001_31__p21__shad__qt_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3931__001_31__p21__shad__fr.png,,Metal Unisex Sunglass,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3931__001_53__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3931__001_53__p21__shad__fr.png,,Metal Unisex Sunglass,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3931__001_56__p21__shad__qt_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3931__001_56__p21__shad__fr.png,,Metal Unisex Sunglass,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3931__001_58__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3931__001_58__p21__shad__fr.png,,Metal Unisex Sunglass,13890
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4454m__f710b1__p21__shad__qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4454m__f710b1__p21__shad__fr.png,,Propionate Unisex Sunglass,19290
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4012__601_1m1_199-new.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4012506011m_17.png,,Ray-Ban | Meta Wayfarer Shiny Black - Gen 2,45700
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4012__601s1z__p21__shad__qt_2_1-new.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4012__601s1z__p21__shad__fr_2.png,,Ray-Ban | Meta Wayfarer Matte Black - Gen 2,45700
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw40126628mf_21-new.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw40126628mf_17.png,,Ray-Ban | Meta Wayfarer Shiny Cosmic Blue - Gen 2,45700
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4013506011m_11_1_1-newwwww.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4013__601_1m__p21__shad__fr_88.png,,Ray-Ban | Meta Headliner Shiny Black - Gen 2,45700
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw40146011m_123.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rw4014__601_1m__p21__shad__fr_1.png,,Ray-Ban | Meta Skyler Shiny Black - Gen 2,45700
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/8/0/8056597662321_001.jpg,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/8/0/8056597662321_002.jpg,,Aviator Large Metal,19090
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/8/0/8056597625869_001.jpg,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/8/0/8056597625869_002.jpg,,Elliot,14990
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb8336mf00271p21shadqt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb8336mf00271p21shadfr.png,,0RB8336M SCUDERIA FERRARI COLLECTION,20990
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb8336mf117h2p21shadqt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb8336mf117h2p21shadfr.png,,0RB8336M SCUDERIA FERRARI COLLECTION,25690
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb0840s9021ap21shadqt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb0840s9021ap21shadfr.png,,Mega Wayfarer,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb234190131p21shadqt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb234190131p21shadfr.png,,Clubmaster Way,12790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb35470011ap21shadqt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb35470011ap21shadfr.png,,Oval,12790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb8097165s3p21_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb8097165s3p21shadfr_2.png,,William Titanium,34090
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rbr0103s00183p21_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rbr0103s00183p21shadfr_2.png,,Round Reverse,16690
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rbr0504s1359vrp21_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rbr0504s1359vrp21shadfr_2.png,,Clubmaster Reverse,14390
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb22891404r5p21_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb22891404r5p21shadfr_2.png,,Mega Balorama,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4398_901_31-p21_shad_qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4398_901_31-p21_shad_fr.png,,ERIK,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3625_002_b1-std_shad_qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3625_002_b1-std_shad_fr.png,,NEW AVIATOR,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3636_92023f-std_shad_qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3636_92023f-std_shad_fr.png,,NEW CARAVAN,14390
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3025_004_71-p21_shad_qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3025_004_71-p21_shad_fr.png,,AVIATOR LARGE METAL,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3016_990_58-std_shad_qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3016_990_58-std_shad_fr.png,,CLUBMASTER,14990
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2132_6430b1-std_shad_qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2132_6430b1-std_shad_fr.png,,NEW WAYFARER,11890
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2186_1292b1-std_shad_qt.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2186_1292b1-std_shad_fr.png,,STATE STREET,13590
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb21401387gg50_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb21401387gg50_3.png,,WAYFARER,24490
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4165_865_87_6.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4165_865_87_4.png,,JUSTIN,12990
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4171_651413_030a_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb4171_651413_000a_1.png,,ERIKA COLOR MIX,11490
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3025_919648_030a_new_1.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3025_919648_000a_new_1.png,,AVIATOR CLASSIC,14990
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3016_w0365_030a-yg.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb3016_w0365_000a-yg.png,,CLUBMASTER CLASSIC,12790
https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2180_601_71_030a.png,https://india.ray-ban.com/media/catalog/product/cache/048600d570cc45aff3335c8130dd2121/0/r/0rb2180_601_71_000a.png,,RB2180,11890`;

// Save the raw CSV file
fs.writeFileSync('rayban.csv', rawCsv.trim(), 'utf8');

function generateLuxuryDescription(title, price) {
  const t = title.toUpperCase();
  if (t.includes('META') || t.includes('GEN 2') || t.includes('HEADLINER') || t.includes('SKYLER')) {
    return 'Smart luxury redefined with next-generation integrated audio, ultra-wide camera precision, and seamless voice intelligence encased in iconic Ray-Ban craft.';
  }
  if (t.includes('FERRARI') || t.includes('LECLERC')) {
    return 'Engineered in collaboration with Scuderia Ferrari, forged with high-performance aerodynamic racing accents and championship-grade composite materials.';
  }
  if (t.includes('TITANIUM')) {
    return 'Ultra-lightweight Japanese aerospace-grade titanium chassis offering featherweight strength, timeless elegance, and hypoallergenic all-day comfort.';
  }
  if (t.includes('REVERSE')) {
    return 'Avant-garde concave bio-nylon lens engineering following the natural curvature of the cheekbone for unprecedented visual clarity and silhouette dynamism.';
  }
  if (t.includes('CHROMANCE')) {
    return 'Advanced color-calibrated Chromance lenses with anti-reflective polar technology, maximizing optical contrast and vibrant field-of-view clarity.';
  }
  if (t.includes('AVIATOR')) {
    return 'The timeless aviation legend, engineered with precision metal rims, teardrop contour balance, and 100% UV mineral glass optics crafted for pure distinction.';
  }
  if (t.includes('WAYFARER')) {
    return 'The definitive icon of rock and cinematic culture, hand-finished with premium acetate and unmistakable sculpted temples.';
  }
  if (t.includes('CLUBMASTER')) {
    return 'Mid-century retro sophistication reimagined with polished metal browline architecture and premium signature rivet detailing.';
  }
  if (t.includes('OPTIC') || t.includes('FRAME')) {
    return 'Architectural optical frame engineered for tailored daily wear with spring-flex temples and premium ergonomic nose contours.';
  }
  return 'Iconic Ray-Ban heritage crafted with artisanal precision, premium UV-shielding mineral optics, and timeless luxury proportion.';
}

function getCategory(title) {
  const t = title.toUpperCase();
  if (t.includes('META') || t.includes('GEN 2') || t.includes('HEADLINER') || t.includes('SKYLER')) return 'Smart / Meta';
  if (t.includes('FERRARI') || t.includes('LECLERC')) return 'Ferrari Collection';
  if (t.includes('TITANIUM')) return 'Titanium';
  if (t.includes('REVERSE')) return 'Reverse Lens';
  if (t.includes('AVIATOR')) return 'Aviator';
  if (t.includes('WAYFARER')) return 'Wayfarer';
  if (t.includes('CLUBMASTER')) return 'Clubmaster';
  if (t.includes('OPTIC') || t.includes('FRAME')) return 'Optical Frames';
  return 'Sunglasses';
}

const lines = rawCsv.trim().split(/\r?\n/);
const products = [];
const aiProducts = [];
const seenKeys = new Set();
let id = 1;

function isMetaRow(mainImg, title) {
  return /\bmeta\b|\bheadliner\b|\bskyler\b|\bgen\s*2\b/i.test(title || '') || /0rw\d/i.test(mainImg || '');
}

for (let i = 1; i < lines.length; i++) {
  const line = lines[i].trim();
  if (!line || line.includes('#VALUE!')) continue;
  
  // Custom simple parser
  const parts = line.split(',');
  if (parts.length < 5) continue;
  
  const mainImg = parts[0].trim();
  const hoverImg = parts[1].trim();
  const priceRaw = parts[parts.length - 1].trim();
  const titleParts = parts.slice(3, parts.length - 1);
  const title = titleParts.join(',').trim();

  const numPrice = parseFloat(priceRaw.replace(/[^0-9.]/g, ''));
  if (!title || !numPrice || !mainImg) continue;

  const dedupeKey = `${mainImg}|${Math.floor(numPrice)}`;
  if (seenKeys.has(dedupeKey)) continue;
  seenKeys.add(dedupeKey);

  const formattedPrice = '₹' + Math.floor(numPrice).toLocaleString('en-IN');
  const description = generateLuxuryDescription(title, numPrice);
  const isMeta = isMetaRow(mainImg, title);
  const category = isMeta ? 'AI Glasses' : getCategory(title);

  const entry = {
    id: id++,
    title: title,
    price: Math.floor(numPrice),
    formattedPrice: formattedPrice,
    mainImage: mainImg,
    hoverImage: hoverImg || mainImg,
    description: description,
    category: category,
    brand: isMeta ? 'Ray-Ban | Meta' : 'Ray-Ban',
    brandSlug: isMeta ? 'ai-glasses' : 'rayban'
  };

  if (isMeta) {
    aiProducts.push(entry);
  } else {
    products.push(entry);
  }
}

fs.writeFileSync('rayban-data.js', 'window.RAYBAN_PRODUCTS = ' + JSON.stringify(products, null, 2) + ';', 'utf8');
fs.writeFileSync('ai-glasses-data.js', 'window.AI_GLASSES_PRODUCTS = ' + JSON.stringify(aiProducts, null, 2) + ';', 'utf8');
console.log('Successfully generated ' + products.length + ' regular Ray-Ban products and ' + aiProducts.length + ' AI Glasses products.');
