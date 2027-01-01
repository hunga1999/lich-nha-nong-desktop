// Tep nay do tools/sinh-du-lieu.mjs sinh ra tu SkyShader.kt cua ban Android, dung sua tay.
export const SHADER = "precision highp float;\n\
uniform vec2 size;\n\
uniform float density;\n\
uniform float time;\n\
uniform float rain;\n\
uniform float wet;\n\
uniform float snow;\n\
uniform float frost;\n\
uniform float damp;\n\
uniform float lean;\n\
uniform float tilt;\n\
uniform float gale;\n\
uniform float full;\n\
uniform vec4 sunny;\n\
uniform float disc;\n\
uniform vec4 shade;\n\
uniform float hidden;\n\
uniform float night;\n\
uniform vec4 tint;\n\
uniform vec4 strike;\n\
uniform vec3 moon;\n\
uniform sampler2D photoMap;\n\
uniform sampler2D blurredMap;\n\
uniform float screenHeight;\n\
out vec4 result;\n\
vec4 photoAt(vec2 p) { return textureLod(photoMap, p / (size * density), 0.0); }\n\
vec4 blurredAt(vec2 p) { return textureLod(blurredMap, p / (size * density), 0.0); }\n\
\n\
float hash(vec2 p) {\n\
    vec3 q = fract(vec3(p.x, p.y, p.x) * 0.1031);\n\
    q += dot(q, q.yzx + 33.33);\n\
    return fract((q.x + q.y) * q.z);\n\
}\n\
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 71.7)); }\n\
\n\
float noise(vec2 p) {\n\
    vec2 i = floor(p);\n\
    vec2 f = fract(p);\n\
    f = f * f * (3.0 - 2.0 * f);\n\
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),\n\
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);\n\
}\n\
float fbm(vec2 p) {\n\
    float v = 0.0;\n\
    float a = 0.5;\n\
    for (int i = 0; i < 5; i++) {\n\
        v += a * noise(p);\n\
        p = vec2(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + 17.3;\n\
        a *= 0.5;\n\
    }\n\
    return v;\n\
}\n\
\n\
vec3 relight(vec3 c) {\n\
    float grey = dot(c, vec3(0.213, 0.715, 0.072));\n\
    return clamp(mix(vec3(grey), c, tint.x) * tint.yzw, 0.0, 1.0);\n\
}\n\
vec3 scene(vec2 u) { return relight(vec3(photoAt(clamp(u, vec2(0.0), size) * density).rgb)); }\n\
vec3 haze(vec2 u) {\n\
    float r = 9.0;\n\
    vec3 c = vec3(blurredAt((u + vec2(r, r)) * density).rgb) + vec3(blurredAt((u + vec2(-r, r)) * density).rgb)\n\
             + vec3(blurredAt((u + vec2(r, -r)) * density).rgb) + vec3(blurredAt((u - vec2(r, r)) * density).rgb);\n\
    return relight(c * 0.25);\n\
}\n\
\n\
// Phu mau c voi do dam a len ket qua dang co\n\
vec4 over(vec4 base, vec3 c, float a) {\n\
    a = clamp(a, 0.0, 1.0);\n\
    return vec4(c * a, a) + base * (1.0 - a);\n\
}\n\
\n\
// Mat giot nuoc: xy la do nghieng cua mat giot, z la do phu\n\
vec3 bead(vec2 d, float r, float seed) {\n\
    if (r < 0.35) return vec3(0.0);\n\
    // Meo nhe cho khoi tron nhu ve bang compa; phan duoi nang hon phan tren\n\
    d.x += r * 0.11 * sin(d.y / r * 1.9 + seed * 6.3);\n\
    d.y += r * 0.08 * sin(d.x / r * 2.3 + seed * 11.0);\n\
    d.x *= 1.0 + 0.22 * clamp(-d.y / r, -0.4, 1.0);\n\
    float l = length(d) / r;\n\
    return vec3(d / r, 1.0 - smoothstep(1.0 - 0.9 / r, 1.0, l));\n\
}\n\
\n\
vec3 keep(vec3 a, vec3 b) { return b.z > a.z ? b : a; }\n\
\n\
// Giot dong li ti: lon dan len roi mat khi bi giot khac cuon di\n\
vec3 beads(vec2 u, float cell, float amount, float salt) {\n\
    vec2 g = u / cell;\n\
    vec2 id = floor(g);\n\
    float age = time * (0.02 + 0.03 * hash(id + salt)) + hash(id + salt + 5.0);\n\
    float turn = floor(age);\n\
    float life = fract(age);\n\
    vec2 key = id + salt + turn * 3.7;\n\
    if (hash(key + 9.0) > amount) return vec3(0.0);\n\
    float big = hash(key + 2.0);\n\
    float r = cell * mix(0.10, 0.34, big * big) * smoothstep(0.0, 0.3, life) * (1.0 - smoothstep(0.96, 1.0, life));\n\
    vec2 center = 0.5 + (hash2(key) - 0.5) * 0.3;\n\
    return bead((g - id - center) * cell, r, big);\n\
}\n\
\n\
// Giot nang chay xuong: di roi khung, duong di ngoan ngoeo, de lai vet uot va hat nho phia sau.\n\
// w la vet uot (cho do kinh sach hoi nuoc)\n\
vec4 runner(vec2 u, vec2 cell, float amount, float salt) {\n\
    float column = floor(u.x / cell.x);\n\
    float seed = hash(vec2(column, salt));\n\
    // Moi giot luc nhanh luc cham khac nhau nhung khong bao gio chay nguoc len\n\
    float pace = time + 1.5 * sin(time * 0.37 + seed * 31.0) + 0.9 * sin(time * 0.83 + seed * 17.0);\n\
    float run = pace * (0.09 + 0.17 * seed) * (rain > 0.0 ? 0.75 + 0.5 * rain : 0.45) + seed * 40.0;\n\
    float beat = 6.2832 * (2.0 + floor(seed * 2.0));\n\
    run += -sin(run * beat) / beat * 0.97 - sin(run * 6.2832) / 6.2832 * 0.5;\n\
    float y = u.y / cell.y - run;\n\
    float row = floor(y);\n\
    float f = y - row;\n\
    vec2 key = vec2(column, row) + salt;\n\
    if (hash(key) > amount) return vec4(0.0);\n\
    float weight = hash(key + 4.0);\n\
    float r = mix(2.6, 5.6, weight);\n\
    // Duong di chi phu thuoc do cao nen vet nam dung cho giot da qua\n\
    float path = (noise(vec2(u.y / 46.0, column * 7.1 + salt)) - 0.5) * 0.62\n\
               + (noise(vec2(u.y / 13.0, column * 3.3 + salt)) - 0.5) * 0.16;\n\
    float x = u.x - (column + 0.5 + path) * cell.x;\n\
    float below = (f - 0.86) * cell.y;\n\
    vec2 d = vec2(x, below);\n\
    // Dang chay thi keo dai ve phia tren\n\
    d.y *= below < 0.0 ? 0.62 : 1.05;\n\
    vec3 drop = bead(d, r, weight);\n\
    float up = clamp(-below / (cell.y * 0.8), 0.0, 1.0);\n\
    float behind = step(below, 0.0);\n\
    float width = r * mix(0.85, 0.30, up);\n\
    float trail = behind * (1.0 - smoothstep(width * 0.6, width, abs(x))) * (1.0 - up) * (1.0 - up);\n\
    // Hat nho sot lai doc vet\n\
    float step_ = 8.5;\n\
    float slot = floor(u.y / step_);\n\
    float some = hash(vec2(slot, column + salt));\n\
    float left = behind * step(0.45, some) * r * 0.42 * some * (1.0 - up) * smoothstep(0.0, 0.10, up);\n\
    vec3 small = bead(vec2(x + (some - 0.7) * r * 0.5, (fract(u.y / step_) - 0.5) * step_), left, some);\n\
    return vec4(keep(drop, small), max(trail, drop.z));\n\
}\n\
\n\
// Mua roi ben ngoai: vet dai do mat (va ong kinh) nhin hat roi nhanh\n\
float streaks(vec2 u, float gap, float len, float speed, float amount, float salt) {\n\
    // Gio giat tung con lam man mua nga nghieng\n\
    u.x += u.y * tilt * (0.85 + 0.30 * noise(vec2(time * 0.6, salt)) + gale * (0.16 * sin(time * 0.9) + 0.09 * sin(time * 2.3 + 1.0)));\n\
    float column = floor(u.x / gap);\n\
    float seed = hash(vec2(column, salt));\n\
    float y = (u.y - time * speed * (0.85 + 0.3 * seed)) / (len * 5.0) + seed * 37.0;\n\
    vec2 key = vec2(column, floor(y) + salt);\n\
    if (hash(key) > amount) return 0.0;\n\
    float f = fract(y) * 5.0 - hash(key + 3.0) * 4.0;\n\
    float along = smoothstep(0.0, 0.75, f) * (1.0 - smoothstep(0.85, 1.0, f));\n\
    float x = abs(fract(u.x / gap) - 0.25 - 0.5 * hash(key + 6.0)) * gap;\n\
    float thin = (0.45 + len * 0.012) * sqrt(1.0 + tilt * tilt);\n\
    return along * (1.0 - smoothstep(thin * 0.3, thin, x));\n\
}\n\
\n\
// Tia set gay khuc: duong gap nhieu tang, co nhanh re\n\
float bolt(vec2 u) {\n\
    float seed = strike.w * 13.0;\n\
    float end = size.y * mix(0.42, 0.62, hash(vec2(seed, 1.0)));\n\
    float path = strike.z * size.x + (noise(vec2(u.y / 70.0, seed)) - 0.5) * 90.0\n\
        + (noise(vec2(u.y / 19.0, seed + 5.0)) - 0.5) * 30.0 + (noise(vec2(u.y / 5.0, seed + 9.0)) - 0.5) * 9.0;\n\
    float d = abs(u.x - path);\n\
    float fade = 1.0 - smoothstep(end * 0.7, end, u.y);\n\
    float light = ((1.0 - smoothstep(0.9, 2.4, d)) + 0.62 * exp(-d / 6.0) + 0.30 * exp(-d / 34.0)) * fade;\n\
    for (int i = 0; i < 3; i++) {\n\
        float k = float(i);\n\
        float from = end * (0.18 + 0.22 * k);\n\
        float go = u.y - from;\n\
        float reach = end * 0.34;\n\
        float side = hash(vec2(seed, k + 20.0)) > 0.5 ? 1.0 : -1.0;\n\
        float x = path + side * go * (0.45 + 0.4 * hash(vec2(seed, k + 30.0))) + (noise(vec2(u.y / 8.0, seed + k * 7.0)) - 0.5) * 14.0 * smoothstep(0.0, 20.0, go);\n\
        float b = abs(u.x - x);\n\
        float on = step(0.0, go) * (1.0 - smoothstep(reach * 0.4, reach, go));\n\
        light += on * (0.8 * (1.0 - smoothstep(0.5, 1.5, b)) + 0.28 * exp(-b / 5.0));\n\
    }\n\
    return light;\n\
}\n\
\n\
// Canh nhin xuyen qua giot nuoc: lon nguoc, vien toi, dom sang phia nguon sang\n\
vec3 glassDrop(vec2 u, vec3 drop, float flash) {\n\
    vec2 n = drop.xy;\n\
    float l = min(length(n), 1.0);\n\
    vec2 at = u - n * (22.0 + 60.0 * l * l);\n\
    vec3 c = mix(scene(at), haze(at), 0.35);\n\
    // Troi nam lon xuong duoi nen day giot sang, dinh giot toi\n\
    c *= 0.72 + 0.62 * smoothstep(-0.7, 0.9, n.y);\n\
    c += 0.10 * smoothstep(0.1, 0.9, n.y) * (1.0 - 0.6 * night);\n\
    c *= 1.0 - 0.50 * pow(l, 5.0);\n\
    float shine = 1.0 - smoothstep(0.08, 0.24, length(n - vec2(-0.34, -0.42)));\n\
    c += shine * mix(0.75, 0.40, night);\n\
    return clamp(c + flash * 0.5, 0.0, 1.0);\n\
}\n\
\n\
vec4 rainOut(vec2 u, float edge) {\n\
    float flash = strike.x;\n\
    vec4 o = vec4(0.0);\n\
    vec3 sky = haze(u);\n\
    // Mua xa thi mo nhu man suong, mua gan thi thua va ro\n\
    float veil = (0.05 + rain * 0.27) * (0.65 + 0.7 * fbm(vec2(u.x / 150.0 + time * 0.12, u.y / 420.0 - time * 0.5)));\n\
    vec3 pale = mix(sky, mix(vec3(0.74, 0.80, 0.85), vec3(0.20, 0.25, 0.34), night), 0.55);\n\
    // Bao thi troi sam lai\n\
    o = over(o, sky * 0.42 + vec3(0.02, 0.03, 0.04), gale * 0.42 * edge);\n\
    o = over(o, pale, veil * edge);\n\
    // Mua phun chi co hat nho roi cham; mua cang to hat cang lon, dai va nhanh\n\
    float fast = mix(0.55, 1.15, rain);\n\
    float far = streaks(u, 5.0, 15.0 * mix(0.45, 1.2, rain), 620.0 * fast, 0.16 + 0.62 * rain, 1.0);\n\
    float mid = streaks(u, 11.0, 30.0 * mix(0.6, 1.2, rain), 880.0 * fast, 0.90 * max(rain - 0.18, 0.0), 2.0);\n\
    float near = streaks(u, 27.0, 58.0 * mix(0.7, 1.25, rain), 1250.0 * fast, 1.10 * max(rain - 0.45, 0.0) + 0.3 * gale, 3.0);\n\
    vec3 drops = mix(sky, vec3(0.90, 0.95, 1.0), mix(0.72, 0.48, night));\n\
    o = over(o, drops, (far * 0.20 + mid * 0.30 + near * 0.36) * (0.60 + 0.65 * rain) * (1.0 + 0.9 * gale) * edge);\n\
    if (GALE) {\n\
        // Man nuoc trang bi gio quat ngang thanh tung dot\n\
        vec2 q = vec2(u.x + u.y * tilt * 0.7 + time * mix(260.0, 520.0, gale), u.y * 1.6);\n\
        float sheet = smoothstep(0.42, 0.78, fbm(vec2(q.x / 330.0, q.y / 190.0)));\n\
        float fine = 0.55 + 0.9 * noise(vec2(q.x / 26.0, (u.y - u.x * 0.35) / 5.0));\n\
        o = over(o, pale, sheet * fine * gale * (0.26 + 0.44 * rain) * edge);\n\
    }\n\
    if (strike.x > 0.0) {\n\
        // May sang bung quanh cho set danh, phan xa toi hon\n\
        vec2 c = vec2(strike.z * size.x, 0.0);\n\
        float clouds = 0.45 + 0.9 * fbm(u / 95.0 + strike.w);\n\
        float glow = exp(-length((u - c) / vec2(size.x * 0.8, size.y * 0.42))) * clouds;\n\
        o = over(o, vec3(0.80, 0.86, 1.0), flash * (0.12 + 0.62 * glow) * edge);\n\
        o = over(o, vec3(0.95, 0.96, 1.0), strike.y * bolt(u) * edge);\n\
    }\n\
    return o;\n\
}\n\
\n\
vec4 pane(vec4 o, vec2 u, float edge) {\n\
    float power = max(max(rain, wet * 0.42), damp * 0.30);\n\
    float falling = step(0.01, rain);\n\
    // Gio manh day dong nuoc tren kinh xien theo\n\
    vec2 g = u + vec2(u.y * (gale * 0.42 - lean * 0.5), 0.0);\n\
    vec4 a = runner(g, vec2(46.0, 250.0), falling > 0.5 ? 0.02 + 0.84 * rain * rain : 0.10, 11.0);\n\
    vec4 b = runner(g + vec2(19.0, 0.0), vec2(33.0, 170.0), falling > 0.5 ? 0.03 + 0.66 * rain * rain : 0.06, 23.0);\n\
    float clear = max(a.w, b.w);\n\
    // Hoi nuoc mong tren mat kinh, giot chay qua thi lau sach\n\
    float mist = falling * (0.22 + 0.24 * rain) * (0.75 + 0.5 * noise(u / 60.0));\n\
    // Nom: hoi nuoc phu loang lo ca tam kinh, day hon o duoi thap\n\
    if (damp > 0.0) mist = max(mist, damp * (0.30 + 0.55 * fbm(u / 110.0 + 3.0)) * mix(0.75, 1.0, u.y / size.y));\n\
    vec3 soft = haze(u);\n\
    if (rain > 0.72) {\n\
        // Mua rat to: nuoc trai thanh mang chay lien tuc, canh phia sau gon song\n\
        float film = smoothstep(0.72, 1.0, rain);\n\
        vec2 q = vec2(g.x / 34.0, g.y / 120.0 - time * 1.5);\n\
        float wave = noise(q) * 0.65 + noise(q * 2.3 + 5.0) * 0.35 - 0.5;\n\
        float side = noise(q + vec2(0.12, 0.0)) * 0.65 + noise(q * 2.3 + vec2(5.28, 5.0)) * 0.35 - 0.5;\n\
        vec3 c = scene(u + vec2((side - wave) * 260.0, wave * 46.0)) + 0.9 * max(wave - side, 0.0);\n\
        o = over(o, c, film * (0.34 + 1.3 * abs(wave)) * edge);\n\
    }\n\
    o = over(o, soft * 0.94 + 0.05 * (1.0 - night), mist * (1.0 - clear) * edge);\n\
    // Mang nuoc con lai tren vet chay bat sang nhe\n\
    o = over(o, vec3(0.92, 0.96, 1.0), clear * clear * mix(0.13, 0.07, night) * edge);\n\
    vec3 drop = keep(a.xyz, b.xyz);\n\
    float free = 1.0 - smoothstep(0.02, 0.3, clear);\n\
    drop = keep(drop, beads(u, 27.0, 0.74 * max(power - 0.12, 0.0), 31.0) * vec3(1.0, 1.0, free));\n\
    drop = keep(drop, beads(u + 7.0, 13.0, 0.06 + 0.52 * power, 47.0) * vec3(1.0, 1.0, free));\n\
    drop = keep(drop, beads(u + 3.0, 6.5, 0.20 + 0.30 * power + 0.35 * damp, 59.0) * vec3(1.0, 1.0, free * 0.8));\n\
    if (drop.z > 0.01) o = over(o, glassDrop(u, drop, strike.x), drop.z * edge * 0.94);\n\
    return o;\n\
}\n\
\n\
// Troi lanh: suong gia ket tinh tu mep kinh vao, canh nhanh nhu duong xi\n\
vec4 rime(vec4 o, vec2 u, float edge) {\n\
    vec2 near = min(u, size - u);\n\
    float e = min(near.x, near.y * 1.6);\n\
    float reach = min(mix(5.0, 40.0, frost), min(size.x, size.y) * 0.12);\n\
    // Giua man hinh khong bao gio co suong, khoi tinh cho nhe may\n\
    if (e > reach * 1.8) return o;\n\
    float grow = 1.0 - smoothstep(0.0, reach, e + (fbm(u / 38.0) - 0.5) * reach * 1.5);\n\
    grow *= edge;\n\
    if (grow <= 0.0) return o;\n\
    vec2 bend = vec2(noise(u / 17.0), noise(u / 17.0 + 9.0)) * 9.0;\n\
    vec2 q = u + bend;\n\
    float needles = 0.0;\n\
    for (int i = 0; i < 3; i++) {\n\
        float turn = 0.35 + float(i) * 1.0472;\n\
        vec2 r = vec2(q.x * cos(turn) + q.y * sin(turn), q.y * cos(turn) - q.x * sin(turn));\n\
        needles = max(needles, (1.0 - smoothstep(0.03, 0.16, abs(noise(vec2(r.x / 26.0, r.y / 3.4) + float(i) * 13.0) - 0.5))));\n\
    }\n\
    float spark = step(0.985, hash(floor(u / 1.6))) * (0.5 + 0.5 * sin(time * 1.7 + hash(floor(u / 1.6) + 4.0) * 40.0));\n\
    vec3 c = mix(vec3(0.90, 0.95, 1.0), vec3(0.55, 0.64, 0.80), night);\n\
    o = over(o, mix(haze(u), c, 0.45), grow * 0.40 * frost);\n\
    return over(o, c, grow * (0.12 + 0.55 * needles + spark) * mix(0.35, 0.70, frost));\n\
}\n\
\n\
// Bong tuyet dap vao kinh: con nguyen canh mot luc roi tan thanh giot nuoc\n\
vec4 landed(vec4 o, vec2 u, float edge) {\n\
    float cell = mix(92.0, 58.0, snow);\n\
    vec2 id = floor(u / cell);\n\
    float age = time * (0.05 + 0.04 * hash(id + 3.0)) + hash(id + 7.0);\n\
    float life = fract(age);\n\
    vec2 key = id + floor(age) * 5.3;\n\
    if (hash(key + 2.0) > mix(0.22, 0.72, snow)) return o;\n\
    vec2 d = (u / cell - id - 0.5 - (hash2(key) - 0.5) * 0.6) * cell;\n\
    float big = hash(key + 8.0);\n\
    float r = mix(4.0, 9.0, big);\n\
    float l = length(d);\n\
    float turn = abs(mod(atan(d.y, d.x) + big * 6.3, 1.0472) - 0.5236);\n\
    vec2 arm = vec2(l * cos(turn), l * sin(turn));\n\
    float star = (1.0 - smoothstep(0.35, 0.95, arm.y)) * (1.0 - smoothstep(r - 0.8, r, arm.x));\n\
    // Hai cap nhanh con tren moi canh\n\
    float twig = abs(arm.y - abs(fract(arm.x / (r * 0.42)) - 0.15) * 2.2);\n\
    star = max(star, (1.0 - smoothstep(0.3, 0.9, twig)) * step(r * 0.35, arm.x) * (1.0 - smoothstep(r * 0.80, r * 0.95, arm.x)) * 0.8);\n\
    float whole = smoothstep(0.0, 0.04, life) * (1.0 - smoothstep(0.30, 0.55, life));\n\
    o = over(o, mix(vec3(1.0), vec3(0.75, 0.82, 0.95), night), star * whole * 0.92 * edge);\n\
    vec3 drop = bead(d, r * 0.5 * smoothstep(0.34, 0.60, life) * (1.0 - smoothstep(0.94, 1.0, life)), big);\n\
    if (drop.z > 0.01) o = over(o, glassDrop(u, drop, 0.0), drop.z * 0.9 * edge);\n\
    return o;\n\
}\n\
\n\
// La bi gio bao cuon bay ngang, xoay lat lien tuc\n\
vec4 leaves(vec4 o, vec2 u, float edge) {\n\
    for (int i = 0; i < 3; i++) {\n\
        float k = float(i);\n\
        float cell = 105.0 + 50.0 * k;\n\
        vec2 p = u;\n\
        p.x += time * (210.0 + 130.0 * k) * (0.6 + 0.6 * gale);\n\
        p.y -= time * (26.0 + 14.0 * k) + sin(time * 1.3 + k * 2.0 + u.x / 160.0) * 16.0;\n\
        vec2 id = floor(p / cell);\n\
        vec2 key = id + k * 41.0;\n\
        if (hash(key) > 0.16 + 0.40 * gale) continue;\n\
        vec2 d = (p / cell - id - 0.5 - (hash2(key + 2.0) - 0.5) * 0.6) * cell;\n\
        float spin = time * (3.0 + 5.0 * hash(key + 3.0)) + hash(key + 5.0) * 6.3;\n\
        d = vec2(d.x * cos(spin) + d.y * sin(spin), d.y * cos(spin) - d.x * sin(spin));\n\
        float long_ = (4.2 + 2.6 * k) * (0.75 + 0.5 * hash(key + 11.0));\n\
        float wide = long_ * (0.12 + 0.34 * abs(sin(spin * 1.7 + 1.0)));\n\
        // Hai cung tron giao nhau thanh hinh la nhon hai dau\n\
        float x = clamp(d.x / long_, -1.0, 1.0);\n\
        float body = 1.0 - smoothstep(wide * (1.0 - x * x) - 0.5, wide * (1.0 - x * x) + 0.5, abs(d.y));\n\
        body *= step(abs(d.x), long_);\n\
        vec3 c = mix(vec3(0.24, 0.36, 0.14), vec3(0.52, 0.40, 0.16), hash(key + 7.0)) * (0.75 + 0.4 * abs(sin(spin)));\n\
        c *= 1.0 - 0.35 * (1.0 - smoothstep(0.2, 0.7, abs(d.y)));\n\
        o = over(o, c * mix(1.0, 0.45, night), body * 0.88 * edge);\n\
    }\n\
    return o;\n\
}\n\
\n\
vec4 snowfall(vec2 u, float edge) {\n\
    vec4 o = vec4(0.0);\n\
    o = over(o, mix(vec3(0.88, 0.91, 0.95), vec3(0.30, 0.35, 0.46), night), mix(0.03, 0.34, snow) * (0.7 + 0.6 * noise(u / 110.0 + vec2(time * 0.08, -time * 0.12))) * edge);\n\
    for (int i = 0; i < 7; i++) {\n\
        float k = float(i) / 6.0;\n\
        float cell = mix(15.0, 120.0, k * k);\n\
        // Bong gan roi nhanh va dat gio nhieu hon bong xa\n\
        vec2 p = u;\n\
        p.x += time * min(tilt, 0.9) * mix(40.0, 170.0, k) + sin(time * 0.35 + k * 9.0) * mix(4.0, 16.0, k);\n\
        // Xoay gio lam tung dam bong dat qua dat lai khong deu\n\
        p.x += (noise(vec2(u.y / 130.0 + time * 0.22, k * 7.0 + time * 0.13)) - 0.5) * mix(14.0, 60.0, k) * (0.6 + 0.8 * snow);\n\
        p.y -= time * mix(17.0, 78.0, k) * mix(0.8, 1.25, snow);\n\
        vec2 id = floor(p / cell);\n\
        vec2 key = id + float(i) * 19.0;\n\
        if (hash(key + 8.0) > mix(0.13, 0.86, snow)) continue;\n\
        float big = hash(key + 5.0);\n\
        float r = mix(0.8, 6.5, k * k) * (0.7 + 0.6 * big) * mix(0.75, 1.20, snow);\n\
        vec2 center = 0.5 + (hash2(key) - 0.5) * 0.45;\n\
        center.x += 0.16 * sin(time * (0.7 + big) + big * 6.3);\n\
        vec2 d = (p / cell - id - center) * cell;\n\
        float turn = atan(d.y, d.x) + time * (big - 0.5);\n\
        float l = length(d) * (1.0 + 0.05 * sin(turn * 3.0) + 0.03 * sin(turn * 7.0 + big * 9.0));\n\
        // Ngoai tam net thi nhoe: bong rat gan mo va trong hon\n\
        float blur = 0.45 + 0.50 * abs(k - 0.45);\n\
        float a = (1.0 - smoothstep(r * (1.0 - blur), r * (1.0 + blur), l)) * mix(0.85, 0.42, k);\n\
        o = over(o, mix(vec3(1.0), vec3(0.72, 0.78, 0.90), night * 0.6), a * edge);\n\
    }\n\
    return o;\n\
}\n\
\n\
vec4 fog(vec2 u, float edge) {\n\
    vec2 p = u / 210.0;\n\
    float drift = time * 0.022;\n\
    float bend = fbm(p * 1.4 + vec2(drift * 0.7, 3.0));\n\
    float back = fbm(vec2(p.x * 0.8 - drift, p.y * 2.1) + bend * 0.9);\n\
    float front = fbm(vec2(p.x * 1.3 - drift * 2.3, p.y * 3.2 + 9.0) + bend * 0.6);\n\
    float v = u.y / size.y;\n\
    // Suong la hoi nuoc lanh nen dong o thap, thua dan len cao\n\
    float low = mix(0.35, 1.0, smoothstep(0.05, 0.75, v));\n\
    float a = (0.20 + 0.75 * smoothstep(0.28, 0.72, back)) * low * 0.62 + 0.40 * smoothstep(0.45, 0.80, front) * low;\n\
    vec3 c = mix(haze(u), mix(vec3(0.88, 0.90, 0.92), vec3(0.24, 0.28, 0.36), night), 0.68);\n\
    return over(vec4(0.0), c, min(a, mix(0.80, 0.52, full)) * edge);\n\
}\n\
\n\
vec4 clouds(vec2 u, float edge) {\n\
    vec2 p = vec2(u.x / 230.0 - time * (0.006 + tilt * 0.02), u.y / 120.0);\n\
    float bend = fbm(p + 4.0);\n\
    float body = fbm(p + bend * 0.8);\n\
    float lit = fbm(p + bend * 0.8 + vec2(0.05, 0.10));\n\
    float v = u.y / size.y;\n\
    float a = smoothstep(0.36, 0.74, body) * (1.0 - smoothstep(0.12, mix(0.95, 0.50, full), v));\n\
    float side = clamp(0.62 + (body - lit) * 3.2, 0.0, 1.0);\n\
    vec3 c = mix(vec3(0.46, 0.51, 0.57), vec3(0.90, 0.92, 0.94), side);\n\
    c = mix(c, c * vec3(0.22, 0.26, 0.38), night);\n\
    return over(vec4(0.0), c, a * 0.50 * edge);\n\
}\n\
\n\
vec4 sun(vec2 u, float edge) {\n\
    vec2 d = u - sunny.xy * size;\n\
    float r = max(length(d), 0.001);\n\
    float low = sunny.z;\n\
    float cloud = sunny.w;\n\
    // Cang thap anh sang xanh cang bi khong khi tan mat, con lai vang cam\n\
    vec3 c = mix(vec3(1.0, 0.975, 0.90), vec3(1.0, 0.64, 0.32), low);\n\
    // May troi ngang thi nang tu tu diu xuong roi sang lai; troi quang thi sang deu\n\
    float open = 1.0 - cloud * 0.62 * smoothstep(0.35, 0.75, noise(vec2(time * 0.07, 2.0)));\n\
    // Quang sang do hoi am va bui: ruc sat mat troi, giam rat nhanh roi loang rong ra ca vom troi\n\
    float halo = 0.50 * exp(-r / 24.0) + 0.27 * exp(-r / 90.0) + mix(0.26, 0.17, low) * exp(-r / 340.0);\n\
    halo += low * 0.20 * exp(-abs(d.y) / 120.0) * exp(-abs(d.x) / 420.0);\n\
    float eaten = abs(shade.w - 1.0) < 0.5 ? hidden : 0.0;\n\
    open *= 1.0 - 0.94 * eaten;\n\
    // Nhat thuc che gan het thi troi toi sam lai nhu chap toi\n\
    vec4 o = over(vec4(0.0), vec3(0.015, 0.03, 0.09), 0.80 * eaten * eaten * eaten);\n\
    o = over(o, c, halo * open);\n\
    vec2 way = d / r;\n\
    if (cloud > 0.0) {\n\
        // Chum tia chi co khi nang lot qua ke may, xoe ra tu mat troi va troi cham theo may\n\
        float ray = noise(way * 5.0 + vec2(time * 0.03, 1.0)) * 0.62 + noise(way * 12.0 - vec2(time * 0.04, 7.0)) * 0.38;\n\
        float beam = smoothstep(0.50, 0.78, ray) * smoothstep(26.0, 130.0, r) * exp(-r / 300.0);\n\
        o = over(o, c, beam * 0.30 * cloud * open);\n\
    }\n\
    if (disc > 0.0 && shade.w > 0.5) {\n\
        // Nhin nhu qua kinh loc: thay ro vien mat troi va vet khuyet do mat trang che\n\
        float R = 22.0;\n\
        vec2 q = d / R;\n\
        float l = length(q);\n\
        float m = length(q - shade.xy);\n\
        float away = smoothstep(-0.03, 0.03, m - shade.z);\n\
        float whole = smoothstep(0.985, 1.0, eaten) * step(1.0, shade.z);\n\
        // Che kin thi hien vanh nhat hoa trang ngoc voi cac dai sang toe ra\n\
        vec2 dir = q / max(l, 0.001);\n\
        float plume = 0.55 + 0.9 * noise(dir * 3.0 + 5.0) * noise(dir * 7.0 + vec2(time * 0.02, 1.0)) + 0.25 * abs(dir.x);\n\
        float corona = exp(-max(l - 1.0, 0.0) * (2.1 / plume)) * away;\n\
        o = over(o, vec3(0.93, 0.96, 1.0), (0.85 * corona + 0.25 * exp(-l * 0.55)) * whole * disc);\n\
        o = over(o, vec3(0.01, 0.015, 0.04), (1.0 - away) * 0.92 * whole * disc);\n\
        o = over(o, mix(vec3(1.0, 0.93, 0.70), vec3(1.0, 0.72, 0.38), low), (1.0 - smoothstep(0.96, 1.04, l)) * away * disc);\n\
    } else if (disc > 0.0) {\n\
        // Nguon sang qua manh nen mat thay quang chay trang, khong thay ro vien; luc thap moi hien tron dia\n\
        float R = mix(13.0, 17.0, low);\n\
        vec3 core = mix(vec3(1.0), vec3(1.0, 0.86, 0.62), low);\n\
        float turn = atan(d.y, d.x);\n\
        float spike = pow(abs(cos(turn * 3.0 + 0.3)), 46.0) * exp(-r / 34.0) * (1.0 - 0.75 * low);\n\
        o = over(o, core, spike * 0.50 * open * disc);\n\
        o = over(o, core, (1.0 - smoothstep(R - mix(7.0, 1.2, low), R + mix(6.0, 1.0, low), r)) * mix(1.0, 0.86, low) * mix(1.0, open, 0.5) * disc);\n\
    }\n\
    // Bui chi loe len khi gan huong nang\n\
    for (int i = 0; i < 2; i++) {\n\
        float k = float(i);\n\
        float cell = 74.0 + 50.0 * k;\n\
        vec2 p = u + vec2(time * (3.0 + 2.0 * k), -time * (1.6 + k) + sin(time * 0.3 + k) * 6.0);\n\
        vec2 id = floor(p / cell);\n\
        vec2 at = (p / cell - id - 0.5 - (hash2(id + k * 31.0) - 0.5) * 0.7) * cell;\n\
        float blink = 0.5 + 0.5 * sin(time * 0.9 + hash(id) * 40.0);\n\
        float s = 0.7 + 1.0 * hash(id + 3.0);\n\
        o = over(o, c, (1.0 - smoothstep(s * 0.3, s * 1.5, length(at))) * blink * 0.42 * exp(-r / 210.0) * open);\n\
    }\n\
    return o * edge;\n\
}\n\
\n\
// Mau cau vong theo goc nhin (do): vong chinh 40.5 tim den 42.4 do, vong phu 50.5 do den 53.5 tim\n\
vec3 spectrum(float x) {\n\
    // Tim, cham, lam, luc, vang, cam, do noi lien nhau\n\
    vec3 c = vec3(0.50, 0.22, 0.95);\n\
    c = mix(c, vec3(0.20, 0.42, 1.0), smoothstep(0.08, 0.26, x));\n\
    c = mix(c, vec3(0.16, 0.86, 0.45), smoothstep(0.28, 0.46, x));\n\
    c = mix(c, vec3(1.0, 0.92, 0.25), smoothstep(0.48, 0.64, x));\n\
    c = mix(c, vec3(1.0, 0.55, 0.14), smoothstep(0.66, 0.80, x));\n\
    c = mix(c, vec3(1.0, 0.20, 0.16), smoothstep(0.80, 0.94, x));\n\
    return c * smoothstep(-0.18, 0.18, x) * (1.0 - smoothstep(0.88, 1.18, x));\n\
}\n\
\n\
vec4 rainbow(vec2 u, float edge) {\n\
    // Tam vong nam duoi chan troi, doi dien mat troi\n\
    vec2 center = full > 0.5 ? vec2(size.x * 0.30, size.y * 0.60) : vec2(size.x * 0.42, size.y * 1.18);\n\
    float radius = full > 0.5 ? min(size.x * 0.98, size.y * 0.47) : min(size.x * 0.62, size.y * 0.98);\n\
    vec2 d = u - center;\n\
    float angle = length(d) / radius * 42.0;\n\
    float up = -d.y / max(length(d), 1.0);\n\
    // Cho dam cho nhat tuy man mua con lai, hai chan mo dan\n\
    float veil = (0.62 + 0.55 * fbm(u / 130.0 + time * 0.01)) * smoothstep(-0.05, 0.42, up) * (0.92 + 0.08 * sin(time * 0.4));\n\
    vec3 one = spectrum((angle - 39.7) / 3.1);\n\
    vec3 two = spectrum((54.0 - angle) / 4.6);\n\
    float inside = 0.11 * (1.0 - smoothstep(39.0, 41.5, angle)) * smoothstep(14.0, 39.0, angle);\n\
    float dark = 0.10 * smoothstep(42.4, 44.0, angle) * (1.0 - smoothstep(48.5, 50.5, angle));\n\
    vec4 o = over(vec4(0.0), vec3(0.10, 0.13, 0.20), dark * veil * edge);\n\
    o = over(o, vec3(1.0), inside * veil * edge);\n\
    vec3 c = (one * 0.50 + two * 0.15) * veil * edge;\n\
    // Anh sang cong them vao troi, khong che canh phia sau\n\
    float a = max(c.r, max(c.g, c.b));\n\
    return vec4(o.rgb * (1.0 - a) + c, o.a * (1.0 - a) + a);\n\
}\n\
\n\
vec4 stars(vec2 u, float edge) {\n\
    vec4 o = vec4(0.0);\n\
    float v = u.y / size.y;\n\
    float high = 1.0 - smoothstep(0.25, mix(0.80, 0.52, full), v);\n\
    // Sao chi hien o cho troi toi, khong nam de len nui, nha, may sang trong tranh\n\
    float seen = dot(haze(u), vec3(0.30, 0.59, 0.11));\n\
    float dark = 1.0 - smoothstep(0.26, 0.50, seen);\n\
    float dim = moon.x < 0.0 ? 1.0 : 0.70 - 0.54 * moon.z;\n\
    float band = (u.x - size.x * 0.25) * 0.55 + (u.y - size.y * 0.16) * 0.83;\n\
    float milk = exp(-band * band / 5200.0) * smoothstep(0.34, 0.78, fbm(u / 58.0)) * (1.0 - 0.6 * smoothstep(0.5, 0.7, fbm(u / 30.0 + 40.0)));\n\
    o = over(o, vec3(0.70, 0.76, 0.95), milk * 0.20 * high * dark * dim * edge);\n\
    for (int i = 0; i < 4; i++) {\n\
        float k = float(i);\n\
        float cell = 11.0 + 13.0 * k;\n\
        vec2 id = floor(u / cell);\n\
        vec2 key = id + k * 23.0;\n\
        vec2 at = (u / cell - id - 0.5 - (hash2(key) - 0.5) * 0.7) * cell;\n\
        // Sao mo thi nhieu, sao sang thi rat it\n\
        float light = pow(hash(key + 4.0), 5.0);\n\
        float heat = hash(key + 6.0);\n\
        vec3 c = heat < 0.5 ? mix(vec3(0.72, 0.82, 1.0), vec3(1.0), heat * 2.0) : mix(vec3(1.0), vec3(1.0, 0.80, 0.58), heat * 2.0 - 1.0);\n\
        // Cang gan chan troi khong khi cang day nen cang nhap nhay\n\
        float shake = 0.12 + 0.50 * smoothstep(0.0, 0.5, v);\n\
        float blink = 1.0 - shake * (0.5 + 0.5 * sin(time * (1.5 + 3.0 * heat) + heat * 50.0) * sin(time * (0.7 + 2.0 * light) + 9.0 * heat));\n\
        float s = 0.40 + 0.22 * k * (0.5 + light);\n\
        float l = length(at);\n\
        float a = (exp(-l * l / (s * s)) + 0.22 * light * exp(-l / (s * 2.6))) * mix(0.25, 1.0, light) * blink;\n\
        o = over(o, c, a * high * dark * dim * edge);\n\
    }\n\
    // Lau lau co mot vet sao bang\n\
    float slot = floor(time / 17.0);\n\
    float age = time - slot * 17.0 - 3.0 - 9.0 * hash(vec2(slot, 1.0));\n\
    if (age > 0.0 && age < 0.9) {\n\
        vec2 from = vec2(size.x * (0.35 + 0.6 * hash(vec2(slot, 2.0))), size.y * 0.02 + size.y * 0.12 * hash(vec2(slot, 3.0)));\n\
        vec2 way = normalize(vec2(-1.0, 0.42 + 0.3 * hash(vec2(slot, 4.0))));\n\
        vec2 d = u - from - way * age * 330.0;\n\
        float along = dot(d, -way);\n\
        float across = abs(d.x * way.y - d.y * way.x);\n\
        float tail = step(0.0, along) * exp(-along / 34.0) * (1.0 - smoothstep(0.3, 1.3, across));\n\
        o = over(o, vec3(0.94, 0.97, 1.0), tail * sin(age / 0.9 * 3.1416) * dark * edge);\n\
    }\n\
    if (moon.x >= 0.0 && full > 0.5) {\n\
        float rise = edge * clamp(min(moon.y, 1.0 - moon.y) / 0.02, 0.0, 1.0);\n\
        vec2 at = vec2(size.x * (0.10 + 0.80 * moon.y), size.y * (0.165 - 0.085 * sin(moon.y * 3.1416)));\n\
        float R = 29.0;\n\
        vec2 d = (u - at) / R;\n\
        float l = length(d);\n\
        vec3 glow = vec3(0.86, 0.90, 1.0);\n\
        o = over(o, glow, moon.z * (0.46 * exp(-max(l - 1.0, 0.0) * 1.1) + 0.20 * exp(-max(l - 1.0, 0.0) * 0.28)) * rise);\n\
        // Ram thi sang ca vung troi, trang khuyet thi gan nhu khong\n\
        o = over(o, glow, moon.z * moon.z * 0.24 * exp(-l * 0.16) * rise);\n\
        if (l < 1.05) {\n\
            vec2 q = vec2(d.x * 0.94 + d.y * 0.34, d.y * 0.94 - d.x * 0.34);\n\
            float z = sqrt(max(1.0 - l * l, 0.0));\n\
            float turn = moon.x * 6.2832;\n\
            float light = smoothstep(-0.03, 0.16, q.x * sin(turn) - z * cos(turn));\n\
            float sea = smoothstep(0.42, 0.66, fbm(q * 1.7 + 8.0));\n\
            vec3 c = min(vec3(1.10, 1.08, 1.02) * (0.88 + 0.22 * fbm(q * 7.0)) * (1.0 - 0.20 * sea) * (0.86 + 0.14 * z), vec3(1.0));\n\
            if (shade.w > 1.5) {\n\
                // Bong trai dat an dan vao; anh sang be cong qua khi quyen nhuom phan do thanh mau dong\n\
                float deep = length(d - shade.xy) / shade.z;\n\
                float inside = 1.0 - smoothstep(0.93, 1.03, deep);\n\
                vec3 copper = mix(vec3(0.50, 0.17, 0.08), vec3(0.86, 0.42, 0.22), smoothstep(0.0, 1.0, deep));\n\
                c = mix(c, c * copper, inside);\n\
            }\n\
            float disc = 1.0 - smoothstep(0.97, 1.03, l);\n\
            // Chi ve phan duoc chieu sang; phan toi trong suot, thay troi phia sau nhu nhin that\n\
            o = over(o, c, disc * light * rise);\n\
        }\n\
    }\n\
    return o;\n\
}\n\
\n\
void main() {\n\
    vec2 p = vec2(gl_FragCoord.x, screenHeight - gl_FragCoord.y);\n\
    vec2 u = p / density;\n\
    // Kin man hinh thi mo dan o mep tren va duoi cho khoi thay duong cat\n\
    float edge = 1.0;\n\
    vec4 o = vec4(0.0);\n\
    if (kind < 0.5) o = vec4(0.0);\n\
    else if (kind < 1.5) o = sun(u, edge);\n\
    else if (kind < 2.5) o = stars(u, edge);\n\
    else if (kind < 4.5) o = rainOut(u, edge);\n\
    else if (kind < 5.5) o = fog(u, edge);\n\
    else if (kind < 6.5) o = snowfall(u, edge);\n\
    else if (kind < 7.5) o = clouds(u, edge);\n\
    else o = rainbow(u, edge);\n\
    if (GALE) o = leaves(o, u, edge);\n\
    if (PANE) o = pane(o, u, edge);\n\
    if (SNOW) o = landed(o, u, edge);\n\
    if (FROST) o = rime(o, u, edge);\n\
    o = clamp(o, 0.0, 1.0);\n\
    result = vec4(min(o.rgb, vec3(o.a)), o.a);\n\
}\n\
";
