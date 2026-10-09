package br.com.brightbee.meumod.client;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import br.com.brightbee.meumod.MeuMod;

import net.minecraft.client.Minecraft;
import net.minecraft.core.ClientAsset;
import net.minecraft.world.entity.player.PlayerModelType;
import net.minecraft.world.entity.player.PlayerSkin;

/**
 * Skins da turma. Cada imagem 64x64 fica em assets/meumod/textures/entity/player/<id>.png.
 * A escolha é salva em config/meumod-skin.txt, dentro da pasta do jogo.
 */
public final class Skins {
	/** modelo: WIDE = braços de 4 pixels (Steve), SLIM = braços de 3 pixels (Alex). */
	public record Opcao(String id, String nome, PlayerModelType modelo) {
		ClientAsset.ResourceTexture textura() {
			return new ClientAsset.ResourceTexture(MeuMod.id("entity/player/" + id));
		}
	}

	public static final List<Opcao> TODAS = List.of(
			new Opcao("chinchin", "CHINCHIN", PlayerModelType.WIDE),
			new Opcao("umushu", "UMUSHU", PlayerModelType.WIDE),
			new Opcao("garroth", "GARROTH", PlayerModelType.SLIM),
			new Opcao("chapatdm", "CHAPATDM", PlayerModelType.WIDE),
			new Opcao("racnela", "RACNELA", PlayerModelType.WIDE),
			new Opcao("lesionardo", "LESIONARDO", PlayerModelType.WIDE));

	private static Opcao atual;

	private Skins() {
	}

	public static Opcao atual() {
		if (atual == null) {
			atual = carregar();
		}
		return atual;
	}

	public static void escolher(Opcao opcao) {
		atual = opcao;
		try {
			Files.createDirectories(arquivo().getParent());
			Files.writeString(arquivo(), opcao.id(), StandardCharsets.UTF_8);
		} catch (IOException e) {
			MeuMod.LOGGER.warn("Não consegui salvar a skin escolhida", e);
		}
	}

	/** Skin do jogador local: corpo e modelo da opção escolhida, capa e elytra originais. */
	public static PlayerSkin aplicar(PlayerSkin original) {
		Opcao o = atual();
		return new PlayerSkin(o.textura(), original.cape(), original.elytra(), o.modelo(), original.secure());
	}

	/** Skin usada na prévia 3D da tela de escolha. */
	public static PlayerSkin previa(Opcao o) {
		return PlayerSkin.insecure(o.textura(), null, null, o.modelo());
	}

	private static Path arquivo() {
		return Minecraft.getInstance().gameDirectory.toPath().resolve("config").resolve("meumod-skin.txt");
	}

	private static Opcao carregar() {
		try {
			String id = Files.readString(arquivo(), StandardCharsets.UTF_8).trim();
			for (Opcao o : TODAS) {
				if (o.id().equals(id)) {
					return o;
				}
			}
		} catch (IOException ignored) {
			// primeira vez: ainda não há escolha salva
		}
		return TODAS.get(0);
	}
}
