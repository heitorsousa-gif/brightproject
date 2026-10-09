package br.com.brightbee.meumod.client.mixin;

import br.com.brightbee.meumod.client.SkinPersonalizada;

import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.world.entity.player.PlayerSkin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Troca a skin do jogador local (só no seu cliente; outros jogadores não veem). */
@Mixin(AbstractClientPlayer.class)
public abstract class AbstractClientPlayerMixin {
	@Inject(method = "getSkin", at = @At("RETURN"), cancellable = true)
	private void meumod$skinPersonalizada(CallbackInfoReturnable<PlayerSkin> cir) {
		if ((Object) this instanceof LocalPlayer) {
			cir.setReturnValue(SkinPersonalizada.aplicar(cir.getReturnValue()));
		}
	}
}
