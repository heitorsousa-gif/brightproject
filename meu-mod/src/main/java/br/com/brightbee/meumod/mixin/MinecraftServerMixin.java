package br.com.brightbee.meumod.mixin;

import br.com.brightbee.meumod.MeuMod;

import net.minecraft.server.MinecraftServer;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Exemplo de mixin: injeta código no começo de MinecraftServer.loadLevel().
 * Mixins permitem alterar qualquer método do jogo, mesmo sem um evento do Fabric API.
 */
@Mixin(MinecraftServer.class)
public class MinecraftServerMixin {
	@Inject(at = @At("HEAD"), method = "loadLevel")
	private void meumod$aoCarregarMundo(CallbackInfo info) {
		MeuMod.LOGGER.info("Mundo carregando (mixin do Meu Mod funcionando)");
	}
}
