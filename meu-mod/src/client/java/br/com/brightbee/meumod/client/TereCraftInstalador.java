package br.com.brightbee.meumod.client;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import br.com.brightbee.meumod.MeuMod;

/**
 * Instala o mapa TereCraft (que vem dentro do mod) na lista de mundos.
 * Quando sai uma versão nova do mapa, a antiga é guardada como "TereCraft (antigo ...)".
 */
public final class TereCraftInstalador {
	private static final String RECURSO = "/terecraft/TereCraft.zip";
	private static final String MARCA = "terecraft.versao";
	private static boolean verificado;

	private TereCraftInstalador() {
	}

	public static void verificar(Path pastaDoJogo) {
		if (verificado) {
			return;
		}
		verificado = true;
		try (InputStream in = TereCraftInstalador.class.getResourceAsStream(RECURSO)) {
			if (in == null) {
				return;
			}
			byte[] zip = in.readAllBytes();
			String versao = lerVersao(zip);
			Path saves = pastaDoJogo.resolve("saves");
			Path mundo = saves.resolve("TereCraft");
			Path marca = mundo.resolve(MARCA);
			if (Files.exists(marca) && Files.readString(marca, StandardCharsets.UTF_8).trim().equals(versao)) {
				return;
			}
			if (Files.exists(mundo)) {
				String quando = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH-mm"));
				Files.move(mundo, saves.resolve("TereCraft (antigo " + quando + ")"));
			}
			extrair(zip, mundo);
			MeuMod.LOGGER.info("Mapa TereCraft instalado (versão {})", versao);
		} catch (IOException e) {
			MeuMod.LOGGER.warn("Não consegui instalar o mapa TereCraft", e);
		}
	}

	private static String lerVersao(byte[] zip) throws IOException {
		try (ZipInputStream zin = new ZipInputStream(new ByteArrayInputStream(zip))) {
			for (ZipEntry e; (e = zin.getNextEntry()) != null; ) {
				if (e.getName().equals(MARCA)) {
					return new String(zin.readAllBytes(), StandardCharsets.UTF_8).trim();
				}
			}
		}
		return "sem-versao";
	}

	private static void extrair(byte[] zip, Path destino) throws IOException {
		Path base = destino.toAbsolutePath().normalize();
		try (ZipInputStream zin = new ZipInputStream(new ByteArrayInputStream(zip))) {
			for (ZipEntry e; (e = zin.getNextEntry()) != null; ) {
				Path alvo = base.resolve(e.getName()).normalize();
				if (!alvo.startsWith(base)) {
					continue; // ignora caminhos fora da pasta do mundo
				}
				if (e.isDirectory()) {
					Files.createDirectories(alvo);
				} else {
					Files.createDirectories(alvo.getParent());
					Files.write(alvo, zin.readAllBytes());
				}
			}
		}
	}
}
