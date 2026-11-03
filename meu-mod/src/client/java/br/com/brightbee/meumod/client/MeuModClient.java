package br.com.brightbee.meumod.client;

import br.com.brightbee.meumod.MeuMod;
import br.com.brightbee.meumod.ModEntities;
import br.com.brightbee.meumod.client.carro.SanderoModel;
import br.com.brightbee.meumod.client.carro.SanderoRenderer;
import br.com.brightbee.meumod.entity.SanderoEntity;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.rendering.v1.ModelLayerRegistry;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;

import net.minecraft.client.gui.components.Button;
import net.minecraft.client.renderer.entity.EntityRenderers;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.worldselection.CreateWorldScreen;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Input;

/** Código que só roda no cliente: renderização, teclas, telas e HUD. */
public class MeuModClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		// Botão "Skin: NOME" no menu principal e na tela de criar mundo
		ScreenEvents.AFTER_INIT.register((client, screen, largura, altura) -> {
			int y;
			if (screen instanceof TitleScreen) {
				TereCraftInstalador.verificar(client.gameDirectory.toPath());
				y = altura / 4 + 48;
			} else if (screen instanceof CreateWorldScreen) {
				y = altura / 2 - 10;
			} else {
				return;
			}
			Button botao = Button.builder(Component.literal("Skin: " + Skins.atual().nome()),
					b -> client.setScreenAndShow(new SkinSelectScreen(screen)))
					.bounds(6, y, 98, 20).build();
			Screens.getWidgets(screen).add(botao);
		});
		// Sandero: modelo, desenho e controles (W/A/S/D, espaço = freio de mão)
		ModelLayerRegistry.registerModelLayer(SanderoRenderer.CAMADA, SanderoModel::createBodyLayer);
		EntityRenderers.register(ModEntities.SANDERO, SanderoRenderer::new);
		ClientTickEvents.START_CLIENT_TICK.register(client -> {
			if (client.player != null && client.player.getControlledVehicle() instanceof SanderoEntity carro) {
				Input teclas = client.player.input.keyPresses;
				carro.setInput(teclas.left(), teclas.right(), teclas.forward(), teclas.backward(), teclas.jump());
				if (client.player.tickCount % 4 == 0) {
					int kmh = Math.round(carro.getKmH());
					String marcha = kmh < 0 ? "R" : kmh == 0 ? "N" : "D";
					client.player.sendOverlayMessage(Component.literal("SANDERO  ")
							.withStyle(ChatFormatting.RED, ChatFormatting.BOLD)
							.append(Component.literal(Math.abs(kmh) + " km/h  " + marcha).withStyle(ChatFormatting.WHITE)));
				}
			}
		});
		MeuMod.LOGGER.info("Parte cliente do Meu Mod carregada");
	}
}
