// Ponte entre a sua live do TikTok e a Pista de Dança do Chat.
// No Render: defina a variável TIKTOK_USER (seu usuário, sem @).
// No computador: node server.js SEU_USUARIO
const http = require('http');
const fs = require('fs');
const path = require('path');

// Nunca deixa o servidor cair por um erro solto
process.on('uncaughtException', (e) => console.log('Erro inesperado:', e && e.message ? e.message : e));
process.on('unhandledRejection', (e) => console.log('Erro inesperado:', e && e.message ? e.message : e));

// aceita "usuario", "@usuario" ou o link da live (tiktok.com/@usuario/live)
const username = (() => {
  let u = String(process.argv[2] || process.env.TIKTOK_USER || '').trim();
  const m = u.match(/@([^/?#\s]+)/); if (m) u = m[1];
  return u.replace(/[@\s/]/g, '');
})();
const PORT = Number(process.env.PORT || 3000);
const clients = new Set();
const st = { usuario: username || null, estado: username ? 'conectando' : 'sem usuario: defina TIKTOK_USER', erro: '', eventos: 0, ultimo: '' };
const ICON192 = Buffer.from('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', 'base64');
const ICON512 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAIAAAB7GkOtAAAQAElEQVR4Aezdu6p1VxUH8MPXSBAtglgFwUIFwc5aEB/DwgdIa+UDWNnmESx9BBFS29gIplFCqhRpLIJNMOS7ZJ/L3ntd5m2M8ZPFOWfvtdacY/zGhD+EYF5997s/cBEgQIBAQYFXD/5HgAABAiUFBEDJsWuawMPDA4TyAgKg/BEAQIBAVQEBUHXy+iZAoLyAACh7BDROgEB1AQFQ/QTonwCBsgICoOzoNU6AQFWBt30LgLcSfhMgQKCYgAAoNnDtEiBA4K2AAHgr4TeBKgL6JPBGQAC8gfCLAAEC1QQEQLWJ65cAAQJvBATAG4g6v3RKgACB1wIC4LWDnwQIECgnIADKjVzDBAhUFXjatwB4KuIzAQIEiggIgCKD1iYBAgSeCgiApyI+E8gqoC8CTwQEwBMQHwkQIFBFQABUmbQ+CRAg8ERAADwByftRZwQIEHgsIAAee/hEgACBMgICoMyoNUqAQFWBa30LgGsyvidAgEByAQGQfMDaI0CAwDUBAXBNxvcEsgjog8AVAQFwBcbXBAgQyC4gALJPWH8ECBC4IiAArsDk+VonBAgQeFlAALzs4tvBAp9//EGpazCv7Qi8KCAAXmTxJQECBOIL3OtAANwTcp8AAQJJBQRA0sFqiwABAvcEBMA9IfcJRBVQN4E7AgLgDpDbBAgQyCogALJOVl8ECBC4IyAA7gDFva1yAgQI3BYQALd93CVAgEBaAQGQdrQaI0CgqsDWvgXAVinPESBAIJmAAEg2UO0QIEBgq4AA2CrlOQJRBNRJYKOAANgI5TECBAhkExAA2SaqHwIECGwUEAAboeI8plICBAhsExAA25w8RYAAgXQCAiDdSDVEgEBVgb19C4C9Yp4nQIBAEgEBkGSQ2iBAgMBeAQGwV8zzBFYVUBeBnQICYCeYxwkQIJBFQABkmaQ+CBAgsFNAAOwEW/dxlREgQGCfgADY5+VpAgQIpBEQAGlGqRECBKoKHO1bAByV894CAj/9zcONq1WBN7b4+larXaxDYLyAABhvbkcCBAgsISAAlhiDIgicEPAqgYMCAuAgnNcIECAQXUAARJ+g+gkQIHBQQAAchFvnNZUQIEDgmIAAOObmLQIECIQXEADhR6gBAgSqCpztWwCcFfQ+gUACn3/8wYJXIMBkpQqAZAPVDgECBLYKCICtUp4jsJqAegicFBAAJwG9ToAAgagCAiDq5NRNgACBkwIC4CTgvNftTIAAgXMCAuCcn7enCnzy14cbV6vSbmzx9a1Wu5xZZ/u/2HNmF+/mExAA+WaqIwIEkgu0ak8AtJK0DgECBIIJCIBgA1MuAQIEWgkIgFaS1iEwSsA+BBoJCIBGkJYhQIBANAEBEG1i6iVAgEAjAQHQCHLcMnYiQIBAGwEB0MbRKgQIEAgnIADCjUzBBAhUFWjdtwBoLWq9SQI//c3DsGtSi7Yl0FhAADQGtRwBAgSiCAiAKJNSJwECBBoLCIDGoJYjQIBAFAEBEGVS6iRAgEBjAQHQGLTfclYmQIBAWwEB0NbTatMEPrn53wZoe3dakzYm0FRAADTltBgBAgTaC/RaUQD0krUuAQIEFhcQAIsPSHkECBDoJSAAeslal0ArAesQ6CQgADrBWpYAAQKrCwiA1SekPgIECHQSEACdYNstayUCBAj0ERAAfVytSmCgwA9/9dnGa2BRtgogIAACDEmJBAjUFOjdtQDoLWx9AgQILCogABYdjLIIECDQW0AA9Ba2PoGjAt4j0FlAAHQGtjwBAgRWFRAAq05GXQQ6CGz8l4UGP9ahUUtuEhAAm5hmPGRPAgQI9BUQAH19rU6AAIFlBQTAsqNRGAECVQVG9S0ARknbhwABAosJCIDFBqIcAgQIjBIQAKOk7UNgq4DnCAwSEACDoG1DgACB1QQEwGoTUQ8BAgQGCQiAQdDbt/EkAQIExggIgDHOL+zy+ccfhL6et/TfH//68PXe735S6joM9fWLz+V9Q+CYgAA45uYtAgQINBcYvaAAGC1uPwIECCwiIAAWGYQyCBAgMFpAAIwWtx+BawK+JzBYQAAMBrcdAQIEVhEQAKtMQh0ECBAYLCAABoNf384dAgQIjBUQAGO97UaAAIFlBATAMqNQCAECVQVm9S0AZsnblwABApMFBMDkAdieAAECswQEwCx5+xJ4K+A3gUkCAmASvG0JECAwW0AAzJ6A/QkQIDBJQABMgv92W38RIEBgjoAAmONuVwIECEwXEADTR6AAAgSqCszuWwDMnoD9CRAgMElAAEyCty0BAgRmCwiA2ROwf10BnROYLCAAJg/A9gQIEJglIABmyduXAAECkwUEwLQB2JgAAQJzBQTAXP/ldv/hrz7beC1XuoIIENgpIAB2gnmcAAECZwVWeV8ArDIJdRAgQGCwgAAYDG47AgQIrCIgAFaZhDrqCOiUwCICAmCRQSiDAAECowUEwGhx+xEgQGARAQEwfBA2JECAwBoCAmCNOaiCAAECwwUEwHByGxIgUFVgtb4FwGoTUQ8BAgQGCQiAQdC2IUCAwGoCAmDaRDb+X+4MfmwaR4WN9UhgMQEBsNhAlEOAAIFRAgJglLR9CBAgsJiAABg2EBsRIEBgLQEBsNY8VEOAAIFhAgJgGLWNCBCoKrBq3wJg1cmoiwABAp0FBEBnYMsTIEBgVQEBsOpk1JVHQCcEFhUQAIsORlkECBDoLSAAegtbnwABAosKCIDug7EBAQIE1hQQAGvORVUECBDoLiAAuhPbgACBqgKr9y0AVp+Q+ggQINBJQAB0grUsAQIEVhcQAKtPSH1xBVROYHEBAbD4gJRHgACBXgICoJesdQkQILC4gADoNiALEyBAYG0BAbD2fFRHgACBbgICoButhQkQqCoQpW8BEGVS6iRAgEBjAQHQGNRyBAgQiCIgAKJMSp1xBFRKIIiAAAgyKGUSIECgtYAAaC1qPQIECAQREADNB2VBAgQIxBAQADHmpEoCBAg0FxAAzUktSIBAVYFofQuAaBNTLwECBBoJCIBGkJYhQIBANAEBEG1i6l1XQGUEggkIgGADUy4BAgRaCQiAVpLWIUCAQDABAdBsYBYiQIBALAEBEGteqiVAgEAzAQHQjNJCBAhUFYjatwCIOjl1EyBA4KSAADgJ6HUCBAhEFRAAUSen7nUEVEIgqIAACDo4ZRMgQOCsgAA4K+h9AgQIBBUQAKcHZwECBAjEFBAAMeemagIECJwWEACnCS1AgEBVgeh9C4DoE1Q/AQIEDgoIgINwXiNAgEB0AQEQfYLqnydgZwLBBQRA8AEqnwABAkcFBMBROe8RIEAguIAAODxALxIgQCC2gACIPT/VEyBA4LCAADhM50UCBKoKZOlbAGSZpD4IECCwU0AA7ATzOAECBLIICIAsk9THOAE7EUgiIACSDFIbBAgQ2CsgAPaKeZ4AAQJJBATA7kF6gQABAjkEBECOOeqCAAECuwUEwG4yLxAgUFUgW98CINtE9UOAAIGNAgJgI5THCBAgkE1AAGSb6MR+vvfvv+26fvH996dc14q8W0ynB67Vc+37iSO2dTIBAZBsoNohQIDAVgEBsFXKcwQIEEgmIAA2D9SDBAgQyCUgAHLNUzcECBDYLCAANlN5kACBqgJZ+xYAWSerLwIECNwREAB3gNwmQIBAVgEBkHWy+monYCUCSQUEQNLBaosAAQL3BATAPSH3CRAgkFRAANwdrAcIECCQU0AA5JyrrggQIHBXQADcJfIAAQJVBbL3LQCyT1h/BAgQuCIgAK7A+JoAAQLZBQRA9gnr77iANwkkFxAAyQesPQIECFwTEADXZHxPgACB5AIC4OqA3SBAgEBuAQGQe766I0CAwFUBAXCVxg0CBKoKVOlbAFSZtD4JECDwREAAPAHxkQABAlUEBECVSetzu4AnCRQREABFBq1NAgQIPBUQAE9FfCZAgEARAQHwbNC+IECAQA0BAVBjzrokQIDAMwEB8IzEFwQIVBWo1rcAqDZx/RIgQOCNgAB4A+EXAQIEqgkIgGoT1+91AXcIFBMQAMUGrl0CBAi8FRAAbyX8JkCAQDEBAfBu4P4gQIBALQEBUGveuiVAgMA7AQHwjsIfBAhUFajatwCoOnl9EyBQXkAAlD8CAAgQqCogAKpOXt/fCviLQFEBAVB08NomQICAAHAGCBAgUFRAADwUnby2CRAoLyAAyh8BAAQIVBUQAFUnr28CBB6qEwiA6idA/wQIlBUQAGVHr3ECBKoLCIDqJ6By/3onUFxAABQ/ANonQKCugACoO3udEyBQXKBwABSfvPYJECgvIADKHwEABAhUFRAAVSevbwKFBbT+WkAAvHbwkwABAuUEBEC5kWuYAAECrwUEwGsHPysJ6JUAgW8EBMA3DH4QIECgnoAAqDdzHRMgQOAbgYIB8E3ffhAgQKC8gAAofwQAECBQVUAAVJ28vgkUFNDyYwEB8NjDJwIECJQREABlRq1RAgQIPBYQAI89fMosoDcCBB4JCIBHHD4QIECgjoAAqDNrnRIgQOCRQKEAeNS3DwQIECgvIADKHwEABAhUFRAAVSevbwKFBLT6soAAeNnFtwQIEEgvIADSj1iDBAgQeFlAALzs4ttMAnohQOBFAQHwIosvCRAgkF9AAOSfsQ4JECDwokCBAHixb18SIECgvIAAKH8EABAgUFVAAFSdvL4JFBDQ4m0BAXDbx10CBAikFRAAaUerMQIECNwWEAC3fdyNLKB2AgRuCgiAmzxuEiBAIK+AAMg7W50RIEDgpkDiALjZt5sECBAoLyAAyh8BAAQIVBUQAFUnr28CiQW0tk1AAGxz8hQBAgTSCQiAdCPVEAECBLYJCIBtTp6KJKBWAgQ2CQiATUweIkCAQD4BAZBvpmE6+s8//jLlugY0pZivN71Wj+8J9BZIGAC9yaxPgACBHAICIMccdUGAAIHdAgJgN5kXCBBYVUBd+wQEwD4vTxMgQCCNgABIM0qNECBAYJ+AANjn5emVBdRGgMAuAQGwi8vDBAgQyCMgAPLMUicECBDYJZAoAHb17WECBAiUFxAA5Y8AAAIEqgoIgKqT1zeBRAJaOSYgAI65eYsAAQLhBQRA+BFqgAABAscEBMAxN2+tJKAWAgQOCQiAQ2xeIkCAQHwBARB/hjogQIDAIYEEAXCoby8RIECgvIAAKH8EABAgUFVAAFSdvL4JJBDQwjkBAXDOz9sECBAIKyAAwo5O4QQIEDgnIADO+Xl7poC9CRA4JSAATvF5mQABAnEFBEDc2amcAAECpwQCB8Cpvr1MgACB8gICoPwRAECAQFUBAVB18vomEFhA6W0EBEAbR6sQIEAgnIAACDcyBRMgQKCNQJgA+OjV/1w3BC6Pw98+fS/3dbK7S6tXH/3cdUPg0ur9P/zLdUPg0irK32ECIAqoOgkQIBBFQABEmZQ6CRAg0FggYAA0FrAcAQIEigoIgKKD1zYBAgQEgDNAgEAYAYW2FRAAbT2tRoAAxatpPwAACBZJREFUgTACAiDMqBRKgACBtgICoK2n1XoKWJsAgaYCAqApp8UIECAQR0AAxJmVSgkQINBUIFAANO3bYgQIECgvIADKHwEABAhUFRAAVSevbwKBBJTaR0AA9HG1KgECBJYXEADLj0iBBAgQ6CMgAPq4WrWlgLUIEOgiIAC6sFqUAAEC6wsIgPVnpEICBAh0EQgQAF36tigBAgTKCwiA8kcAAAECVQUEQNXJ65tAAAEl9hUQAH19rU6AAIFlBQTAsqNRGAECBPoKCIC+vlY/I+BdAgS6CgiArrwWJ0CAwLoCAmDd2aiMAAECXQUWDoCufVucAAEC5QUEQPkjAIAAgaoCAqDq5PVNYGEBpY0REABjnO1CgACB5QQEwHIjURABAgTGCAiAMc522SPgWQIEhggIgCHMNiFAgMB6AgJgvZmoiAABAkMEFgyAIX3bhAABAuUFBED5IwCAAIGqAgKg6uT1TWBBASWNFRAAY73tRoAAgWUEBMAyo1AIAQIExgoIgLHedrsl4B4BAkMFBMBQbpsRIEBgHQEBsM4sVEKAAIGhAgsFwNC+bUaAAIHyAgKg/BEAQIBAVQEBUHXy+iawkIBS5ggIgDnudiVAgMB0AQEwfQQKIECAwBwBATDH3a6XAv4mQGCKgACYwm5TAgQIzBcQAPNnoAICBAhMEVggAKb0bVMCBAiUFxAA5Y8AAAIEqgoIgKqT1zeBBQSUMFdAAMz1tzsBAgSmCQiAafQ2JkCAwFwBATDXv/buuidAYKqAAJjKb3MCBAjMExAA8+ztTIAAgakCEwNgat82J0CAQHkBAVD+CAAgQKCqgACoOnl9E5goYOs1BATAGnNQBQECBIYLCIDh5DYkQIDAGgICYI051KpCtwQILCEgAJYYgyIIECAwXkAAjDe3IwECBJYQmBAAS/StCAIECJQXEADljwAAAgSqCgiAqpPXN4EJArZcS0AArDUP1RAgQGCYgAAYRm0jAgQIrCUgANaaR+5qdEeAwFICAmCpcSiGAAEC4wQEwDhrOxEgQGApgYEBsFTfiiFAgEB5gTAB8OFX33HdELg8yb/+0ZeuGwKXVl99+E/XDYFLqy/++DPXDYFLqyh/hwmAKKDqJEDguYBv1hQQAGvORVUECBDoLiAAuhPbgAABAmsKhAmAP3z6nuuGwOXxevXRb9e6Fqvn0ur9X/7LdUPg0uqjV39y3RC4tIryd5gAiAKqTgIECEQREABRJqVOAgQINBYYEACNK7YcAQIECDQREABNGC1CgACBeAICIN7MVEwgjIBC1xYQAGvPR3UECBDoJiAAutFamAABAmsLCIC15xO7OtUTILC0gABYejyKI0CAQD8BAdDP1soECBBYWqBjACzdt+IIECBQXkAAlD8CAAgQqCogAKpOXt8EOgpYOoaAAIgxJ1USIECguYAAaE5qQQIECMQQEAAx5hSrStUSIBBCQACEGJMiCRAg0F5AALQ3tSIBAgRCCHQIgBB9K5IAAQLlBQRA+SMAgACBqgICoOrk9U2gg4AlYwkIgFjzUi0BAgSaCQiAZpQWIkCAQCwBARBrXmtXqzoCBEIJCIBQ41IsAQIE2gkIgHaWViJAgEAogYYBEKpvxRIgQKC8gAAofwQAECBQVUAAVJ28vgk0FLBUTAEBEHNuqiZAgMBpAQFwmtACBAgQiCkgAGLOba2qVUOAQEgBARBybIomQIDAeQEBcN7QCgQIEAgp0CAAQvataAIECJQXEADljwAAAgSqCgiAqpPXN4EGApaILSAAYs9P9QQIEDgsIAAO03mRAAECsQUEQOz5za3e7gQIhBYQAKHHp3gCBAgcFxAAx+28SYAAgdACJwIgdN+KJ0CAQHkBAVD+CAAgQKCqgACoOnl9Ezgh4NUcAgIgxxx1QYAAgd0CAmA3mRcIECCQQ0AA5Jjj2C7sRoBACgEBkGKMmiBAgMB+AQGw38wbBAgQSCFwIABS9K0JAgQIlBcQAOWPAAACBKoKCICqk9c3gQMCXsklIAByzVM3BAgQ2CwgADZTeZAAAQK5BARArnn27cbqBAikEhAAqcapGQIECGwXEADbrTxJgACBVAI7AiBV35ohQIBAeQEBUP4IACBAoKqAAKg6eX0T2CHg0ZwCAiDnXHVFgACBuwIC4C6RBwgQIJBTQADknGvbrqxGgEBKAQGQcqyaIkCAwH0BAXDfyBMECBBIKbAhAFL2rSkCBAiUFxAA5Y8AAAIEqgoIgKqT1zeBDQIeyS0gAHLPV3cECBC4KiAArtK4QYAAgdwCAiD3fM91520CBFILCIDU49UcAQIErgsIgOs27hAgQCC1wI0ASN235ggQIFBeIEwA/PFHX7puCFye5K8+/LPrhsCl1Rd//5nrhsCl1Ydf/d51Q+DSKsrfYQIgCqg6CWQQ0EMNAQFQY866JECAwDMBAfCMxBcECBCoISAAasx5X5eeJkCghIAAKDFmTRIgQOC5gAB4buIbAgQIlBB4IQBK9K1JAgQIlBcQAOWPAAACBKoKCICqk9c3gRcEfFVLQADUmrduCRAg8E5AALyj8AcBAgRqCQiAWvO+3a27BAiUEhAApcatWQIECHwrIAC+tfAXAQIESglcBECpvjVLgACB8gICoPwRAECAQFUBAVB18vomcCHgz5oCAqDm3HVNgACBBwHgEBAgQKCogAAoOvhHbftAgEBJAQFQcuyaJkCAwIN/BOQQECBAoKrAq4eHqq3rmwABArUF/COg2vPXPQEChQUEQOHha50AgdoC/wcAAP//3aMcVwAAAAZJREFUAwAwb1DEI3BELwAAAABJRU5ErkJggg==', 'base64');

function send(ev) {
  if (ev.type !== 'status' && ev.type !== 'viewers' && ev.type !== 'reset') { st.eventos++; st.ultimo = ev.type + (ev.user ? ' de ' + ev.user : ''); }
  const line = 'data: ' + JSON.stringify(ev) + '\n\n';
  for (const res of clients) res.write(line);
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/events')) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    clients.add(res);
    res.write('data: ' + JSON.stringify(Object.assign({ type: 'status' }, st)) + '\n\n');
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.url.startsWith('/manifest.webmanifest')) {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json' });
    return res.end(JSON.stringify({
      name: 'Pista de Dança do Chat', short_name: 'Pista', start_url: '/', scope: '/',
      display: 'fullscreen', display_override: ['fullscreen', 'standalone'],
      background_color: '#0b0b14', theme_color: '#0b0b14',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      ],
    }));
  }
  if (req.url.startsWith('/icon-192.png') || req.url.startsWith('/icon-512.png')) {
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
    return res.end(req.url.startsWith('/icon-192') ? ICON192 : ICON512);
  }
  if (req.url.startsWith('/status')) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify(Object.assign({ jogadores_na_tela: clients.size }, st), null, 2));
  }
  if (req.url.startsWith('/health')) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  if (req.url.startsWith('/modelos/lista')) {
    let itens = [];
    try { itens = fs.readdirSync(path.join(__dirname, 'modelos')).filter(n => /\.glb$/i.test(n)).map(n => ({ nome: n, kb: Math.round(fs.statSync(path.join(__dirname, 'modelos', n)).size / 1024) })); } catch (e) {}
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(itens));
  }
  if (req.url.startsWith('/modelos/')) {
    const nome = path.basename(decodeURIComponent(req.url.split('?')[0]));
    const arq = path.join(__dirname, 'modelos', nome);
    if (!/\.glb$/i.test(nome) || !fs.existsSync(arq)) { res.writeHead(404); return res.end('nao encontrado'); }
    res.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Cache-Control': 'public, max-age=86400' });
    return fs.createReadStream(arq).pipe(res);
  }
  if (req.url.split('?')[0] === '/chefao') {
    return fs.readFile(path.join(__dirname, 'chefao.html'), (err, data) => {
      if (err) { res.writeHead(500); return res.end('chefao.html nao encontrado'); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  }  if (req.url.split('?')[0] === '/briga') {
    return fs.readFile(path.join(__dirname, 'briga.html'), (err, data) => {
      if (err) { res.writeHead(500); return res.end('briga.html nao encontrado'); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  }
  fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
    if (err) { res.writeHead(500); return res.end('index.html nao encontrado'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
});

// mantém a conexão aberta e informa o estado da ligação com a live
function setEstado(e, erro) { st.estado = e; st.erro = erro || ''; send(Object.assign({ type: 'status' }, st)); }
setInterval(() => { send(Object.assign({ type: 'status' }, st)); }, 5000);
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 15000);

server.listen(PORT, '0.0.0.0', () => {
  console.log('Jogo no ar na porta ' + PORT);
  console.log('Teste sem live: adicione /?demo=1 no endereço');
});

const visto = {};
const pessoasVistas = new Set();
// Cada pessoa tem UM id fixo, mesmo que cada tipo de evento traga um dado diferente (número da conta, @usuario, nome)
const alias = new Map();      // qualquer identificador conhecido -> id da pessoa
const nomes = new Map();      // id da pessoa -> melhor nome para mostrar
const soNumero = (s) => /^\d+$/.test(s);
function who(d, tipo) {
  d = d || {};
  const u = d.user || {};
  const txt = (x) => (x === undefined || x === null ? '' : String(x).trim());
  const ids = [d.userId, u.userId, d.uniqueId, u.uniqueId, u.displayId, d.displayId, u.secUid, d.secUid]
    .map((x) => txt(x).toLowerCase()).filter((x) => x && !/^0+$/.test(x) && x !== 'undefined' && x !== 'null' && x !== 'nan'); // ignora vazio e "0" (o TikTok manda 0 quando falta o dado)
  const nickEv = txt(d.nickname) || txt(u.nickname);
  if (!ids.length && nickEv) ids.push('nome:' + nickEv.toLowerCase()); // último recurso
  if (tipo && !visto[tipo]) { // mostra uma vez nos Logs o formato de cada tipo de evento, para diagnóstico
    visto[tipo] = true;
    console.log('Formato do evento ' + tipo + ':', Object.keys(d).join(','), '| user:', Object.keys(u).join(','), '| ids:', ids.join(',') || '(vazio)');
  }
  if (!ids.length) return { user: '', nick: '' };
  let id = '';
  for (const k of ids) { if (alias.has(k)) { id = alias.get(k); break; } }
  if (!id) id = ids.find((k) => !soNumero(k)) || ids[0];
  if (alias.size > 20000) { alias.clear(); nomes.clear(); }
  ids.forEach((k) => { if (!alias.has(k)) alias.set(k, id); }); // nunca junta duas pessoas que já eram diferentes
  const legivel = ids.find((k) => !soNumero(k) && !k.startsWith('nome:'));
  if (nickEv) nomes.set(id, nickEv);
  else if (!nomes.has(id) && legivel) nomes.set(id, legivel);
  if (!pessoasVistas.has(id)) { pessoasVistas.add(id); st.pessoas = pessoasVistas.size; if (pessoasVistas.size <= 8) console.log('Nova pessoa:', id, '| nome:', nomes.get(id) || '-', '| dados:', ids.join(',')); }
  return { user: id, nick: nomes.get(id) || (soNumero(id) ? 'visitante' : id) };
}
function comPessoa(tipo, d, extra) {
  const p = who(d, tipo);
  if (!p.user) return; // sem como identificar a pessoa: ignora
  if (tipo !== 'member') { st.ultimas = st.ultimas || []; st.ultimas.push(tipo + ': ' + p.nick + ' (' + p.user + ')'); if (st.ultimas.length > 8) st.ultimas.shift(); }
  send(Object.assign({ type: tipo === 'member' ? 'join' : tipo }, p, extra || {}));
}

if (!username) {
  console.log('Sem usuário do TikTok: rodando só em modo demo. Defina TIKTOK_USER para ligar na live.');
} else {
  let Conn;
  try {
    const tlc = require('tiktok-live-connector');
    Conn = tlc.TikTokLiveConnection || tlc.WebcastPushConnection;
  } catch (e) {
    console.log('Biblioteca do TikTok não instalada. O jogo segue em modo demo.', e.message);
    st.estado = 'biblioteca do TikTok nao instalada'; st.erro = e.message;
  }

  if (Conn) {
    const opcoes = {};
    if (process.env.SIGN_API_KEY) opcoes.signApiKey = String(process.env.SIGN_API_KEY).trim(); // opcional: chave da Euler Stream, aumenta o limite de conexões
    let conn;
    try { conn = new Conn(username, opcoes); } catch (e) { conn = new Conn(username); }
    try { st.biblioteca = require('tiktok-live-connector/package.json').version; } catch (e) {}
    console.log('Usuário: @' + username + ' | biblioteca ' + (st.biblioteca || '?') + ' | chave de assinatura: ' + (opcoes.signApiKey ? 'sim' : 'não'));
    conn.on('chat', (d) => comPessoa('chat', d, { text: d.comment || '' }));
    conn.on('like', (d) => comPessoa('like', d, { count: d.likeCount || 1 }));
    conn.on('follow', (d) => comPessoa('follow', d));
    conn.on('member', (d) => comPessoa('member', d));
    // outras formas de a pessoa aparecer: compartilhar, assinar, enviar emote
    ['share', 'subscribe', 'emote'].forEach((n) => conn.on(n, (d) => comPessoa('member', d)));
    // lista de quem está assistindo (os que o TikTok informa): entram sem expulsar ninguém se a pista estiver cheia
    // diagnóstico: quantas mensagens de cada tipo chegam do TikTok (aparece em /status, campo "mensagens")
    st.mensagens = {};
    conn.on('decodedData', (tipo) => { try { const k = String(tipo); st.mensagens[k] = (st.mensagens[k] || 0) + 1; } catch (e) {} });
    // contagem de espectadores por consulta à sala (plano B, caso o TikTok não mande a contagem sozinho)
    const achaContagem = (o, nivel) => {
      if (!o || typeof o !== 'object' || (nivel || 0) > 4) return null;
      for (const k of ['user_count', 'viewerCount', 'total_user', 'userCount']) if (typeof o[k] === 'number') return o[k];
      for (const k of Object.keys(o)) { const r = achaContagem(o[k], (nivel || 0) + 1); if (r !== null) return r; }
      return null;
    };
    let sondando = false;
    const sondar = async () => {
      if (sondando) return; sondando = true;
      try {
        const f = conn.fetchRoomInfo || conn.getRoomInfo; if (!f) return;
        const n = achaContagem(await f.call(conn));
        if (typeof n === 'number') { st.espectadores = n; st.fonteContagem = 'sala'; send({ type: 'viewers', count: n }); }
      } catch (e) { st.erroContagem = String(e && e.message || e).slice(0, 120); }
      finally { sondando = false; }
    };
    setInterval(() => { if (st.estado === 'conectado') sondar(); }, 45000);
    conn.on('roomUser', (d) => {
      if (!visto.roomUser) { visto.roomUser = true; console.log('Formato do evento roomUser:', Object.keys(d || {}).join(',')); }
      try { if (typeof d.viewerCount === 'number') { st.espectadores = d.viewerCount; st.fonteContagem = 'roomUser'; send({ type: 'viewers', count: d.viewerCount }); } } catch (e) {}
      try { (d.topViewers || []).slice(0, 40).forEach((v) => { if (v && v.user) comPessoa('member', { user: v.user }, { soft: true }); }); } catch (e) {}
    });
    conn.on('gift', (d) => {
      const gd = d.giftDetails || d;
      const tipo = gd.giftType !== undefined ? gd.giftType : d.giftType;
      // presente em sequência só conta quando a sequência termina
      if (tipo === 1 && !d.repeatEnd) return;
      comPessoa('gift', d, {
        gift: gd.giftName || d.giftName || 'presente',
        diamonds: (gd.diamondCount || d.diamondCount || 1) * (d.repeatCount || 1),
      });
    });

    let tentando = false, timer = null, espera = 30000;
    const depois = (ms) => { if (timer) return; timer = setTimeout(() => { timer = null; conectar(); }, ms); };
    const conectar = () => {
      if (tentando) return; tentando = true; setEstado('conectando');
      conn.connect()
        .then(() => { tentando = false; espera = 30000; console.log('Conectado à live de @' + username); setEstado('conectado'); })
        .catch((e) => {
          tentando = false;
          const msg = e && e.message ? e.message : String(e);
          const limite = /rate.?limit|too many connections|rate_limit/i.test(msg);
          const off = !limite && /offline|not live|isn.t live|isn.t online|not online|UserOffline|LIVE_ENDED|not currently/i.test((e && e.name || '') + ' ' + msg);
          // espera cada vez mais, para não gastar o limite diário de conexões do serviço de assinatura
          espera = limite ? 15 * 60000 : off ? Math.min(Math.round(espera * 1.5), 180000) : Math.min(espera * 2, 300000);
          console.log(limite ? 'Limite diário de conexões atingido. Defina SIGN_API_KEY (chave grátis em eulerstream.com). Nova tentativa em ' + Math.round(espera / 60000) + ' min.'
            : off ? 'A live de @' + username + ' não está no ar. Nova tentativa em ' + Math.round(espera / 1000) + 's.'
            : 'Não consegui conectar. Nova tentativa em ' + Math.round(espera / 1000) + 's. Motivo: ' + msg);
          setEstado(limite ? 'limite diario atingido: crie uma chave SIGN_API_KEY' : off ? 'aguardando a live ligar' : 'erro ao conectar', msg.replace(/[\n\t|+\-]{3,}/g, ' ').slice(0, 300));
          depois(espera);
        });
    };
    conn.on('disconnected', () => { console.log('Live desconectada. Reconectando em 20s.'); setEstado('desconectado'); send({ type: 'reset' }); depois(15000); });
    conn.on('streamEnd', () => { console.log('A live terminou.'); send({ type: 'reset' }); });
    conn.on('error', (e) => { const msg = e && e.message ? e.message : String(e); console.log('Erro:', msg); st.erro = msg; });
    conectar();
  }
}
