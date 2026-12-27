// Configuração online do Supabase (opcional — sem preencher, o jogo funciona em modo local).
// Como ativar o Ranking Online, Presença ao Vivo e Duelo pela Internet:
// 1. Crie um projeto gratuito em https://supabase.com
// 2. No painel do Supabase, abra "SQL Editor" e execute o conteúdo do arquivo "supabase-setup.sql"
// 3. Em "Project Settings" -> "API", copie a "Project URL" e a chave pública "anon public"
// 4. Cole abaixo e hospede a pasta do jogo (ex: Netlify Drop, Vercel ou GitHub Pages)

window.ONLINE_CONFIG = {
  supabaseUrl: '',      // Ex: 'https://xxxxxxxxxxxx.supabase.co'
  supabaseAnonKey: '',  // Ex: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
};
