import fs from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { transform as transformJs } from 'esbuild';
import { transform as transformCss } from 'lightningcss';

const root = process.cwd();
const jsPath = path.join(root, 'script.js');
const cssPath = path.join(root, 'style.css');

const [js, css] = await Promise.all([
    fs.readFile(jsPath, 'utf8'),
    fs.readFile(cssPath, 'utf8')
]);

const [minifiedJs, minifiedCss] = await Promise.all([
    transformJs(js, { loader: 'js', minify: true, target: 'es2022' }),
    Promise.resolve(transformCss({
        filename: 'style.css',
        code: Buffer.from(css),
        minify: true,
        targets: { chrome: 100 }
    }))
]);

await Promise.all([
    fs.writeFile(jsPath, minifiedJs.code),
    fs.writeFile(cssPath, minifiedCss.code)
]);

if (process.argv.includes('--gzip')) {
    for (const relativePath of ['index.html', 'style.css', 'script.js', 'assets/proyects.json']) {
        const filePath = path.join(root, relativePath);
        const data = await fs.readFile(filePath);
        await fs.writeFile(filePath + '.gz', gzipSync(data, { level: 9 }));
    }
}

console.log('Minified CSS and JavaScript' + (process.argv.includes('--gzip') ? ' and generated gzip audit assets.' : '.'));
