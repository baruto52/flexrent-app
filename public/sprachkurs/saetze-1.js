// Her satır: Almanca|Türkçe — her konuda 50 cümle.
var KONULAR = [];
KONULAR.push({ id: "selam", tr: "Selamlaşma ve nezaket", de: "Begrüßung", s: `
Guten Morgen!|Günaydın!
Guten Tag!|İyi günler!
Guten Abend!|İyi akşamlar!
Gute Nacht!|İyi geceler!
Hallo, wie geht es dir?|Merhaba, nasılsın?
Wie geht es Ihnen?|Nasılsınız?
Danke, mir geht es gut.|Teşekkür ederim, iyiyim.
Und dir?|Ya sen?
Und Ihnen?|Ya siz?
Es geht so.|Şöyle böyle.
Mir geht es heute nicht so gut.|Bugün pek iyi değilim.
Auf Wiedersehen!|Hoşça kalın!
Tschüss!|Hoşça kal!
Bis morgen!|Yarın görüşürüz!
Bis später!|Sonra görüşürüz!
Bis bald!|Yakında görüşürüz!
Bis nächste Woche!|Haftaya görüşürüz!
Schönen Tag noch!|İyi günler dilerim!
Schönes Wochenende!|İyi hafta sonları!
Danke, gleichfalls!|Teşekkürler, size de!
Vielen Dank!|Çok teşekkür ederim!
Vielen Dank für Ihre Hilfe.|Yardımınız için çok teşekkür ederim.
Bitte schön.|Buyurun.
Gern geschehen.|Rica ederim.
Kein Problem.|Sorun değil.
Entschuldigung!|Affedersiniz!
Es tut mir leid.|Üzgünüm.
Das macht nichts.|Önemli değil.
Das war keine Absicht.|Bilerek olmadı.
Herzlich willkommen!|Hoş geldiniz!
Kommen Sie bitte herein.|Lütfen içeri girin.
Nehmen Sie bitte Platz.|Lütfen oturun.
Nach Ihnen, bitte.|Önce siz buyurun.
Darf ich kurz stören?|Bir dakika rahatsız edebilir miyim?
Haben Sie einen Moment Zeit?|Bir dakikanız var mı?
Einen Moment, bitte.|Bir dakika, lütfen.
Ja, gerne.|Evet, memnuniyetle.
Nein, danke.|Hayır, teşekkürler.
Natürlich.|Elbette.
Vielleicht.|Belki.
Alles Gute zum Geburtstag!|Doğum günün kutlu olsun!
Herzlichen Glückwunsch!|Tebrikler!
Gute Besserung!|Geçmiş olsun!
Guten Appetit!|Afiyet olsun!
Viel Glück!|Bol şans!
Viel Erfolg!|Başarılar!
Gute Reise!|İyi yolculuklar!
Mein herzliches Beileid.|Başınız sağ olsun.
Schön, Sie zu sehen.|Sizi görmek ne güzel.
Grüßen Sie Ihre Familie von mir.|Ailenize benden selam söyleyin.
` });
KONULAR.push({ id: "tanisma", tr: "Tanışma ve aile", de: "Kennenlernen", s: `
Wie heißen Sie?|Adınız ne?
Wie heißt du?|Adın ne?
Ich heiße Ali.|Benim adım Ali.
Freut mich, Sie kennenzulernen.|Tanıştığımıza memnun oldum.
Woher kommen Sie?|Nerelisiniz?
Ich komme aus der Türkei.|Türkiye'den geliyorum.
Ich bin in Istanbul geboren.|İstanbul'da doğdum.
Wo wohnen Sie?|Nerede oturuyorsunuz?
Ich wohne in Berlin.|Berlin'de oturuyorum.
Seit wann sind Sie in Deutschland?|Ne zamandan beri Almanya'dasınız?
Ich bin seit zwei Monaten hier.|İki aydır buradayım.
Ich bin neu in Deutschland.|Almanya'da yeniyim.
Wie alt sind Sie?|Kaç yaşındasınız?
Ich bin dreißig Jahre alt.|Otuz yaşındayım.
Wann haben Sie Geburtstag?|Doğum gününüz ne zaman?
Mein Geburtstag ist im Mai.|Doğum günüm mayısta.
Sind Sie verheiratet?|Evli misiniz?
Ich bin verheiratet.|Evliyim.
Ich bin ledig.|Bekârım.
Ich bin geschieden.|Boşandım.
Haben Sie Kinder?|Çocuğunuz var mı?
Ich habe zwei Kinder.|İki çocuğum var.
Ich habe keine Kinder.|Çocuğum yok.
Meine Tochter ist fünf Jahre alt.|Kızım beş yaşında.
Mein Sohn geht zur Schule.|Oğlum okula gidiyor.
Das ist mein Mann.|Bu benim kocam.
Das ist meine Frau.|Bu benim karım.
Meine Eltern leben in der Türkei.|Annem ve babam Türkiye'de yaşıyor.
Ich habe einen Bruder und eine Schwester.|Bir erkek ve bir kız kardeşim var.
Meine Familie ist groß.|Ailem kalabalık.
Meine Großeltern wohnen in einem Dorf.|Büyükannemle büyükbabam bir köyde oturuyor.
Mein Onkel wohnt auch hier.|Amcam da burada oturuyor.
Was machen Sie beruflich?|Ne iş yapıyorsunuz?
Ich suche gerade Arbeit.|Şu anda iş arıyorum.
Ich lerne Deutsch.|Almanca öğreniyorum.
Ich wohne allein.|Yalnız yaşıyorum.
Ich wohne mit meiner Familie zusammen.|Ailemle birlikte yaşıyorum.
Das ist ein Freund von mir.|Bu bir arkadaşım.
Kennen wir uns?|Tanışıyor muyuz?
Wir haben uns schon einmal gesehen.|Daha önce görüşmüştük.
Können wir uns duzen?|Birbirimize sen diyebilir miyiz?
Gefällt es Ihnen hier?|Burayı beğeniyor musunuz?
Mir gefällt die Stadt sehr gut.|Şehir çok hoşuma gidiyor.
Ich vermisse meine Familie.|Ailemi özlüyorum.
Ich möchte hier bleiben.|Burada kalmak istiyorum.
Wie schreibt man Ihren Namen?|Adınız nasıl yazılıyor?
Ich buchstabiere meinen Namen.|Adımı harf harf söylüyorum.
Wie ist Ihre Telefonnummer?|Telefon numaranız nedir?
Haben Sie Haustiere?|Evcil hayvanınız var mı?
Wir haben eine Katze.|Bir kedimiz var.
` });
KONULAR.push({ id: "dil", tr: "Anlamak ve anlatmak", de: "Verständigung", s: `
Sprechen Sie Türkisch?|Türkçe biliyor musunuz?
Sprechen Sie Englisch?|İngilizce biliyor musunuz?
Ich spreche nur ein bisschen Deutsch.|Çok az Almanca konuşuyorum.
Ich verstehe Sie nicht.|Sizi anlamıyorum.
Ich habe das nicht verstanden.|Bunu anlamadım.
Können Sie das bitte wiederholen?|Bunu tekrar eder misiniz lütfen?
Bitte sprechen Sie langsamer.|Lütfen daha yavaş konuşun.
Können Sie bitte lauter sprechen?|Daha yüksek sesle konuşur musunuz lütfen?
Was bedeutet dieses Wort?|Bu kelime ne demek?
Wie sagt man das auf Deutsch?|Buna Almancada ne denir?
Wie spricht man das aus?|Bu nasıl telaffuz edilir?
Können Sie das bitte aufschreiben?|Bunu yazar mısınız lütfen?
Können Sie mir helfen?|Bana yardım edebilir misiniz?
Ich brauche Hilfe.|Yardıma ihtiyacım var.
Ich habe eine Frage.|Bir sorum var.
Was ist das?|Bu ne?
Wer ist das?|Bu kim?
Warum?|Neden?
Wie bitte?|Efendim?
Jetzt verstehe ich.|Şimdi anlıyorum.
Ich weiß es nicht.|Bilmiyorum.
Ich bin mir nicht sicher.|Emin değilim.
Ist das richtig so?|Böyle doğru mu?
Das ist richtig.|Bu doğru.
Das ist falsch.|Bu yanlış.
Können Sie mir das erklären?|Bunu bana açıklayabilir misiniz?
Können Sie mir ein Beispiel geben?|Bana bir örnek verebilir misiniz?
Bitte korrigieren Sie mich.|Lütfen beni düzeltin.
Ich habe einen Fehler gemacht.|Bir hata yaptım.
Ich lerne jeden Tag neue Wörter.|Her gün yeni kelimeler öğreniyorum.
Ich besuche einen Deutschkurs.|Bir Almanca kursuna gidiyorum.
Wann beginnt der Kurs?|Kurs ne zaman başlıyor?
Wie viel kostet der Kurs?|Kurs ne kadar?
Ich möchte mich für den Integrationskurs anmelden.|Uyum kursuna kaydolmak istiyorum.
Ich habe die Prüfung bestanden.|Sınavı geçtim.
Deutsch ist nicht einfach.|Almanca kolay değil.
Ihr Deutsch ist sehr gut.|Almancanız çok iyi.
Ich möchte besser sprechen.|Daha iyi konuşmak istiyorum.
Ich brauche einen Dolmetscher.|Bir tercümana ihtiyacım var.
Kann jemand für mich übersetzen?|Benim için çeviri yapabilecek biri var mı?
Haben Sie das auch auf Türkisch?|Bunun Türkçesi de var mı?
Meinen Sie das hier?|Bunu mu demek istiyorsunuz?
Das habe ich nicht gemeint.|Onu demek istemedim.
Lassen Sie mich kurz überlegen.|Biraz düşüneyim.
Haben Sie mich verstanden?|Beni anladınız mı?
Ich kann das lesen, aber nicht schreiben.|Bunu okuyabiliyorum ama yazamıyorum.
Das Wort habe ich vergessen.|Kelimeyi unuttum.
Bitte haben Sie etwas Geduld mit mir.|Lütfen bana biraz sabır gösterin.
Zeigen Sie es mir bitte.|Bana gösterin lütfen.
Alles klar, danke.|Tamam anladım, teşekkürler.
` });
KONULAR.push({ id: "yol", tr: "Yol sormak ve tarif", de: "Wegbeschreibung", s: `
Entschuldigung, wo ist der Bahnhof?|Affedersiniz, tren garı nerede?
Wie komme ich zum Rathaus?|Belediyeye nasıl gidebilirim?
Wo ist die nächste Apotheke?|En yakın eczane nerede?
Gibt es hier einen Supermarkt?|Burada bir süpermarket var mı?
Ist das weit von hier?|Buradan uzak mı?
Es ist ganz in der Nähe.|Çok yakında.
Gehen Sie geradeaus.|Düz gidin.
Gehen Sie nach links.|Sola gidin.
Gehen Sie nach rechts.|Sağa gidin.
Biegen Sie an der Ampel rechts ab.|Trafik ışığında sağa dönün.
Nehmen Sie die zweite Straße links.|Soldan ikinci sokağa girin.
Gehen Sie über die Brücke.|Köprüden geçin.
Es ist auf der rechten Seite.|Sağ tarafta.
Es ist auf der linken Seite.|Sol tarafta.
Das ist gegenüber der Kirche.|Kilisenin karşısında.
Das ist neben der Post.|Postanenin yanında.
Das ist hinter dem Bahnhof.|Garın arkasında.
Das ist an der Ecke.|Köşede.
Ich habe mich verlaufen.|Kayboldum.
Ich suche diese Adresse.|Bu adresi arıyorum.
Können Sie mir das auf der Karte zeigen?|Bana haritada gösterebilir misiniz?
Wo bin ich hier?|Ben şu anda neredeyim?
Wie heißt diese Straße?|Bu sokağın adı ne?
Wie lange dauert es zu Fuß?|Yürüyerek ne kadar sürer?
Zu Fuß sind es zehn Minuten.|Yürüyerek on dakika.
Sie sind in die falsche Richtung gegangen.|Yanlış yöne gitmişsiniz.
Sie müssen zurückgehen.|Geri dönmeniz gerekiyor.
Ich bin auch nicht von hier.|Ben de buralı değilim.
Wo ist die Toilette?|Tuvalet nerede?
Wo ist der Eingang?|Giriş nerede?
Wo ist der Ausgang?|Çıkış nerede?
Gibt es hier einen Aufzug?|Burada asansör var mı?
In welchem Stock ist das Büro?|Ofis kaçıncı katta?
Im dritten Stock.|Üçüncü katta.
Im Erdgeschoss.|Zemin katta.
Wo kann ich hier parken?|Burada nereye park edebilirim?
Ist das Parken hier kostenlos?|Burada park etmek ücretsiz mi?
Hier dürfen Sie nicht parken.|Buraya park edemezsiniz.
Wo ist die nächste Tankstelle?|En yakın benzin istasyonu nerede?
Bitte einmal volltanken.|Depoyu doldurun lütfen.
Ich habe eine Reifenpanne.|Lastiğim patladı.
Mein Auto springt nicht an.|Arabam çalışmıyor.
Ist der Weg gesperrt?|Yol kapalı mı?
Wir treffen uns vor dem Eingang.|Girişin önünde buluşuyoruz.
Ich warte vor dem Haus.|Evin önünde bekliyorum.
Ich bin gleich da.|Hemen geliyorum.
Wo sind Sie gerade?|Şu anda neredesiniz?
Folgen Sie den Schildern.|Tabelaları takip edin.
Gibt es hier einen Spielplatz?|Burada çocuk parkı var mı?
Danke, ich finde es schon.|Teşekkürler, bulurum.
` });
KONULAR.push({ id: "ulasim", tr: "Otobüs, tren ve taksi", de: "Bus und Bahn", s: `
Wo ist die Bushaltestelle?|Otobüs durağı nerede?
Welcher Bus fährt zum Bahnhof?|Hangi otobüs gara gidiyor?
Wann kommt der nächste Bus?|Bir sonraki otobüs ne zaman geliyor?
Fährt dieser Bus ins Zentrum?|Bu otobüs merkeze gidiyor mu?
Eine Fahrkarte nach Köln, bitte.|Köln'e bir bilet, lütfen.
Einfach oder hin und zurück?|Tek yön mü, gidiş dönüş mü?
Hin und zurück, bitte.|Gidiş dönüş, lütfen.
Was kostet eine Tageskarte?|Günlük bilet ne kadar?
Ich möchte eine Monatskarte kaufen.|Aylık bilet almak istiyorum.
Wo kann ich eine Fahrkarte kaufen?|Nereden bilet alabilirim?
Der Automat funktioniert nicht.|Otomat çalışmıyor.
Von welchem Gleis fährt der Zug?|Tren hangi perondan kalkıyor?
Der Zug fährt von Gleis drei ab.|Tren üçüncü perondan kalkıyor.
Wann fährt der Zug ab?|Tren ne zaman kalkıyor?
Wann kommen wir an?|Ne zaman varıyoruz?
Der Zug hat Verspätung.|Tren rötarlı.
Wie viel Verspätung hat der Zug?|Trenin ne kadar rötarı var?
Der Zug fällt heute aus.|Tren bugün iptal.
Muss ich umsteigen?|Aktarma yapmam gerekiyor mu?
Sie müssen in Frankfurt umsteigen.|Frankfurt'ta aktarma yapmanız gerekiyor.
Wo muss ich aussteigen?|Nerede inmem gerekiyor?
Ich möchte hier aussteigen.|Burada inmek istiyorum.
Können Sie mir sagen, wann ich aussteigen muss?|Ne zaman inmem gerektiğini söyler misiniz?
Ist dieser Platz frei?|Burası boş mu?
Dieser Platz ist besetzt.|Burası dolu.
Ich habe diesen Platz reserviert.|Bu yeri ayırtmıştım.
Die Fahrkarten, bitte.|Biletler, lütfen.
Hier ist meine Fahrkarte.|İşte biletim.
Ich habe meine Fahrkarte verloren.|Biletimi kaybettim.
Ich habe den Bus verpasst.|Otobüsü kaçırdım.
Der Bus war sehr voll.|Otobüs çok kalabalıktı.
Lassen Sie mich bitte durch.|Geçebilir miyim lütfen?
Möchten Sie sich setzen?|Oturmak ister misiniz?
Können Sie mir mit dem Kinderwagen helfen?|Bebek arabası için yardım eder misiniz?
Ich habe meine Tasche im Zug vergessen.|Çantamı trende unuttum.
Wo ist das Fundbüro?|Kayıp eşya bürosu nerede?
Wie viele Haltestellen sind es noch?|Kaç durak kaldı?
An der nächsten Haltestelle steige ich aus.|Bir sonraki durakta iniyorum.
Rufen Sie mir bitte ein Taxi.|Bana bir taksi çağırın lütfen.
Fahren Sie mich bitte zum Flughafen.|Beni havaalanına götürün lütfen.
Was kostet die Fahrt ungefähr?|Yol yaklaşık ne kadar tutar?
Halten Sie bitte hier an.|Burada durun lütfen.
Ich fahre mit dem Fahrrad zur Arbeit.|İşe bisikletle gidiyorum.
Darf ich mein Fahrrad mitnehmen?|Bisikletimi yanıma alabilir miyim?
Wann fährt die letzte Bahn?|Son tren kaçta?
Mein Flug geht um neun Uhr.|Uçağım saat dokuzda.
Wo kann ich mein Gepäck abgeben?|Bagajımı nereye verebilirim?
Mein Koffer ist nicht angekommen.|Bavulum gelmedi.
Ich möchte meinen Führerschein umschreiben lassen.|Ehliyetimi Alman ehliyetine çevirtmek istiyorum.
Bitte vorsichtig fahren!|Lütfen dikkatli sürün!
` });
KONULAR.push({ id: "market", tr: "Market alışverişi", de: "Einkaufen im Supermarkt", s: `
Wo finde ich Milch?|Sütü nerede bulabilirim?
Wo stehen die Eier?|Yumurtalar nerede?
Haben Sie frisches Brot?|Taze ekmeğiniz var mı?
Was kostet das?|Bu ne kadar?
Das ist zu teuer.|Bu çok pahalı.
Das ist günstig.|Bu ucuz.
Ist das im Angebot?|Bu indirimde mi?
Ich hätte gern ein Kilo Tomaten.|Bir kilo domates istiyorum.
Ein halbes Kilo Käse, bitte.|Yarım kilo peynir, lütfen.
Zweihundert Gramm Oliven, bitte.|İki yüz gram zeytin, lütfen.
Darf es etwas mehr sein?|Biraz fazla olsa olur mu?
Ja, das ist in Ordnung.|Evet, olur.
Sonst noch etwas?|Başka bir şey var mı?
Das ist alles, danke.|Hepsi bu kadar, teşekkürler.
Ist da Schweinefleisch drin?|İçinde domuz eti var mı?
Haben Sie Fleisch vom Rind?|Dana etiniz var mı?
Ist das Fleisch halal?|Bu et helal mi?
Ich esse kein Schweinefleisch.|Domuz eti yemiyorum.
Ist da Alkohol drin?|İçinde alkol var mı?
Welche Zutaten sind da drin?|İçindekiler neler?
Bis wann ist das haltbar?|Bunun son kullanma tarihi ne zaman?
Das Brot ist von gestern.|Ekmek dünden kalma.
Der Joghurt ist abgelaufen.|Yoğurdun tarihi geçmiş.
Haben Sie auch türkischen Tee?|Türk çayınız da var mı?
Wir brauchen noch Kartoffeln und Zwiebeln.|Patates ve soğan da lazım.
Ich nehme drei Äpfel.|Üç elma alıyorum.
Die Bananen sind noch grün.|Muzlar daha ham.
Wo ist die Kasse?|Kasa nerede?
Stehen Sie an?|Sırada mısınız?
Ich war zuerst hier.|Önce ben geldim.
Möchten Sie vorgehen?|Öne geçmek ister misiniz?
Ich habe nur zwei Sachen.|Sadece iki parçam var.
Zahlen Sie bar oder mit Karte?|Nakit mi kartla mı ödeyeceksiniz?
Kann ich mit Karte zahlen?|Kartla ödeyebilir miyim?
Ich zahle bar.|Nakit ödüyorum.
Haben Sie es passend?|Bozuk paranız var mı?
Ich habe es leider nicht kleiner.|Maalesef bozuğum yok.
Ich brauche den Kassenbon.|Fişe ihtiyacım var.
Eine Tüte, bitte.|Bir poşet, lütfen.
Ich brauche keine Tüte.|Poşete ihtiyacım yok.
Hier stimmt etwas nicht.|Burada bir yanlışlık var.
Sie haben mir zu wenig Geld zurückgegeben.|Bana eksik para üstü verdiniz.
Wo ist der Pfandautomat?|Depozito otomatı nerede?
Auf dieser Flasche ist Pfand.|Bu şişenin depozitosu var.
Ich brauche einen Einkaufswagen.|Bir alışveriş arabasına ihtiyacım var.
Können Sie mir einen Euro wechseln?|Bana bir euro bozabilir misiniz?
Wann schließen Sie heute?|Bugün kaçta kapatıyorsunuz?
Sind Sie am Sonntag geöffnet?|Pazar günü açık mısınız?
Am Sonntag haben die Geschäfte geschlossen.|Pazar günü dükkânlar kapalı.
Ich gehe einmal in der Woche einkaufen.|Haftada bir kez alışverişe gidiyorum.
` });
KONULAR.push({ id: "magaza", tr: "Giyim ve mağaza", de: "Kleidung und Geschäfte", s: `
Kann ich Ihnen helfen?|Size yardımcı olabilir miyim?
Ich möchte mich nur umsehen.|Sadece bakıyorum.
Ich suche eine Jacke für den Winter.|Kışlık bir mont arıyorum.
Ich brauche warme Schuhe.|Kalın ayakkabıya ihtiyacım var.
Welche Größe haben Sie?|Kaç beden giyiyorsunuz?
Ich habe Größe vierzig.|Kırk beden giyiyorum.
Ich habe Schuhgröße zweiundvierzig.|Ayakkabı numaram kırk iki.
Kann ich das anprobieren?|Bunu deneyebilir miyim?
Wo sind die Umkleidekabinen?|Kabinler nerede?
Das passt mir gut.|Bu bana tam oldu.
Das passt mir nicht.|Bu bana olmadı.
Die Hose ist zu lang.|Pantolon çok uzun.
Das Hemd ist zu eng.|Gömlek çok dar.
Die Schuhe drücken.|Ayakkabılar sıkıyor.
Haben Sie das eine Nummer größer?|Bunun bir numara büyüğü var mı?
Haben Sie das in Schwarz?|Bunun siyahı var mı?
Welche Farben gibt es?|Hangi renkler var?
Das gefällt mir.|Bunu beğendim.
Das gefällt mir nicht.|Bunu beğenmedim.
Ich nehme es.|Bunu alıyorum.
Ich überlege es mir noch.|Biraz daha düşüneceğim.
Steht mir das?|Bu bana yakışıyor mu?
Das steht dir sehr gut.|Bu sana çok yakışıyor.
Gibt es darauf Rabatt?|Bunda indirim var mı?
Wann beginnt der Schlussverkauf?|Sezon sonu indirimi ne zaman başlıyor?
Ich möchte das umtauschen.|Bunu değiştirmek istiyorum.
Ich möchte das zurückgeben.|Bunu iade etmek istiyorum.
Haben Sie den Kassenbon noch?|Fişiniz duruyor mu?
Ich habe den Kassenbon verloren.|Fişi kaybettim.
Kann ich mein Geld zurückbekommen?|Paramı geri alabilir miyim?
Das Gerät ist kaputt.|Cihaz bozuk.
Wie lange habe ich Garantie?|Garantim ne kadar sürüyor?
Können Sie das reparieren?|Bunu tamir edebilir misiniz?
Wo finde ich Kinderkleidung?|Çocuk giyimini nerede bulabilirim?
Die Kinderabteilung ist im ersten Stock.|Çocuk reyonu birinci katta.
Es ist ein Geschenk.|Bu bir hediye.
Können Sie es als Geschenk einpacken?|Hediye paketi yapabilir misiniz?
Haben Sie Gutscheine?|Hediye çekiniz var mı?
Aus welchem Material ist das?|Bu neyden yapılmış?
Ist das aus Baumwolle?|Bu pamuklu mu?
Kann man das in der Maschine waschen?|Bu makinede yıkanır mı?
Ich brauche einen Regenschirm.|Bir şemsiyeye ihtiyacım var.
Verkaufen Sie auch Socken?|Çorap da satıyor musunuz?
Der Reißverschluss ist kaputt.|Fermuar bozuk.
Können Sie die Hose kürzen?|Pantolonu kısaltabilir misiniz?
Das ist gerade ausverkauft.|Bu şu anda tükendi.
Wann bekommen Sie neue Ware?|Yeni mal ne zaman geliyor?
Können Sie es für mich bestellen?|Benim için sipariş edebilir misiniz?
Können Sie das nach Hause liefern?|Bunu eve teslim edebilir misiniz?
Ich kaufe oft gebrauchte Sachen.|Sık sık ikinci el eşya alırım.
` });
