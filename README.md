# Estrela de Belém — A Jornada dos Reis Magos

Jogo de plataforma colorido estilo Mario Bros sobre a jornada dos 3 Reis Magos até Belém!

## Recursos
- **3 Reis Magos jogáveis:** Melchior (Ouro), Gaspar (Incenso) e Baltazar (Mirra) — cada um com ataque e Milagre Especial próprios.
- **4 fases temáticas:** Deserto Dourado, Desfiladeiro dos Bandidos, Vale da Guerra e Noite Estrelada até Belém (com chefe e cena do Presépio).
- **Mecânicas clássicas e temáticas:** água para o camelo, fontes sagradas (+1 vida extra), blocos `?`, estrelas e essências de poder.
- **Ranking Geral, Presença ao Vivo e Modo Duelo:** suporte a Supabase (online) com fallback local entre abas.

## Como ativar o modo online (Supabase)
1. Crie um projeto gratuito em https://supabase.com
2. Execute o arquivo `supabase-setup.sql` no **SQL Editor**
3. Preencha `supabaseUrl` e `supabaseAnonKey` (chave pública `anon` / publishable) em `online-config.js`
