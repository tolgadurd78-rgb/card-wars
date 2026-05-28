# Card Wars Hosting

Bu oyun ayni Wi-Fi disinda oynanacaksa internette acik duran bir host gerekir. Host eklenince senin PC'nin acik kalmasi gerekmez; oyuncular host adresine girer.

## En kolay yol: Render

1. Bu klasoru GitHub reposu olarak yukle.
2. Render'da `New > Blueprint` sec.
3. Bu repoyu bagla.
4. Render `render.yaml` dosyasini okuyup web servisini kurar.
5. Yayindaki adres su sekilde olur:
   `https://card-wars-fan-game.onrender.com/`

Arkadas linkleri otomatik olarak su formatta uretilir:
`https://HOST_ADRESI/?room=ODA_KODU`

## Railway veya Heroku benzeri servisler

Bu proje `package.json` ve `Procfile` icerir. Start komutu:

```bash
npm start
```

Sunucu otomatik olarak hostun verdigi `PORT` degerini kullanir.

## Docker ile calistirma

```bash
docker build -t card-wars .
docker run -p 8787:8787 card-wars
```

Sonra ac:
`http://localhost:8787/`

## Muzik dosyasi

Tema muzigi kullanmak icin mp3 dosyasini buraya koy:

`assets/audio/theme.mp3`

Oyun bu dosyayi bulursa otomatik loop olarak kullanir.

## Not

Farkli sehirlerden oynanacaksa oyuncularin internete bagli olmasi gerekir. Hosting bu isi PC'ne bagli olmaktan cikarir, ama tamamen internetsiz uzaktan oyun mumkun degildir.
