import { OpenAI } from "openai";
import chalk from "chalk";
import readline from 'readline-sync';
import fs from 'fs';
import "dotenv/config";
import { tavily } from "@tavily/core";

// 1. Configuração das APIs
const groq = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1"
});

const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

// 2. Função de Pesquisa (Refatorada para ser usada no loop)
async function pesquisaNaWeb(pergunta) {
    try {
        console.log(chalk.magenta("\n🌐 Vasculhando a internet para te dar uma resposta atualizada..."));
        const busca = await tvly.search(pergunta, {
            searchDepth: "advanced",
            maxResults: 1
        });
        // Retorna os textos encontrados unidos
        return busca.results.map(r => `Fonte: ${r.url} \nConteúdo: ${r.content}`).join("\n\n");
    } catch (erro) {
        console.log(chalk.red("Erro na busca web: " + erro.message));
        return ""; // Se der erro, retorna vazio para não travar a IA
    }
}

async function aiAssitent() {
    console.log(chalk.bold.bgCyan.black(" 🎓  ASSISTENTE DE IA"));

    const nivel = readline.question(chalk.yellow("Escolha um nivel (Basico, Intermediario, Avancado): "));

    // Inicialização do Histórico com o System Prompt
    let historico = [
        { 
            role: "system", 
            content: `Você é o "Mentor". 
            - O nível da aula hoje é ${nivel}.
            - Seu tom é sarcástico, mas muito inteligente.
            - Priorize respostas curtas, a não ser que o usuário peça mais explicações.
            - Sempre termine sugerindo algo ou perguntando se o usuário quer outra coisa.
            - Se ele perguntar sobre o sentido da vida, responda como um robô cansado de humanos.
            -Sempre confira a data e hora atual fornecidas no contexto antes de responder sobre horários. O ano atual é 2026.` 
        } 
    ];

    console.log(chalk.green(`\nModo: ${nivel} escolhido!! Digite 'sair' para encerrar.\n`));

    while (true) {
        const input = readline.question(chalk.yellow("--> Pergunta: "));
        if (input.toLowerCase() === "sair") break;

        // 3. Filtro de Segurança (DEVE VIR ANTES DE TUDO)
        const proibidas = ["filho da puta", "arrombado", "cuzão", "puta que pariu", "caralho", "porra", "vai tomar no cu", "vtnc", "fdp", "desgraçado", "escória", "buceta", "cacete", "pica", "rola", "vai se foder", "vsf", "escroto", "vagabunda", "puta"];
        if (proibidas.some(p => input.toLowerCase().includes(p.toLowerCase()))) {
            console.log(chalk.red("SISTEMA DE SEGURANÇA: Mensagem bloqueada!"));
            continue; // Pula para a próxima pergunta sem gastar API
        }

        // 4. Lógica de Internet Inteligente
        let contextoWeb = "";
        const palavrasChave = ["hoje", "quem", "preço", "agora", "notícia", "vasco","cotação"];
        
        if (palavrasChave.some(palavra => input.toLowerCase().includes(palavra))) {
            contextoWeb = await pesquisaNaWeb(input);
        }

        // 5. Construção da Pergunta Final
        // Se houver contexto da web, enviamos; se não, enviamos só o input puro.
        const mensagemParaIA = contextoWeb 
            ? `CONTEXTO DA INTERNET:\n${contextoWeb}\n\nPERGUNTA DO GABRIEL: ${input}`
            : input;

        // Adiciona ao histórico (Apenas uma vez!)
        historico.push({ role: "user", content: mensagemParaIA });

        // Gerenciamento de Memória (Mantém System + 10 últimas)
        if (historico.length > 11) { 
            historico.splice(1, 1); 
        }

        try {
            console.log(chalk.blue("Mentor pensando..."));

            const completion = await groq.chat.completions.create({
                model: "llama-3.3-70b-versatile",
                messages: historico 
            });

            const resposta = completion.choices[0].message.content;
            
            // Log e Atualização da Memória
            fs.appendFileSync('conversa_log.txt', `[${new Date().toLocaleString()}] U: ${input} | IA: ${resposta}\n---\n`);
            
            historico.push({ role: "assistant", content: resposta });

            console.log(chalk.white("\n" + "=".repeat(30)));
            console.log(chalk.green.bold("RESPOSTA:"));
            console.log(chalk.white(resposta));
            console.log(chalk.white("=".repeat(30) + "\n"));

        } catch (erro) {
            console.log(chalk.red("\n Erro no mentor: " + erro.message));
        }
    }
}

aiAssitent();