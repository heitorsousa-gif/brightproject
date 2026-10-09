package br.com.brightbee.meumod.client;

import br.com.brightbee.meumod.MeuMod;

import net.minecraft.core.ClientAsset;
import net.minecraft.world.entity.player.PlayerModelType;
import net.minecraft.world.entity.player.PlayerSkin;

/**
 * Skin do personagem principal (o jogador local).
 * A imagem fica em assets/meumod/textures/entity/player/skin_personalizada.png (64x64).
 */
public final class SkinPersonalizada {
	/** WIDE = braços de 4 pixels (Steve), SLIM = braços de 3 pixels (Alex). */
	public static final PlayerModelType MODELO = PlayerModelType.WIDE;

	private static final ClientAsset.ResourceTexture TEXTURA =
			new ClientAsset.ResourceTexture(MeuMod.id("entity/player/skin_personalizada"));

	private SkinPersonalizada() {
	}

	/** Mantém capa e elytra originais e troca só o corpo e o modelo. */
	public static PlayerSkin aplicar(PlayerSkin original) {
		return new PlayerSkin(TEXTURA, original.cape(), original.elytra(), MODELO, original.secure());
	}
}
