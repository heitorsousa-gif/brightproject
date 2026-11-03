package br.com.brightbee.meumod;

import com.mojang.brigadier.arguments.IntegerArgumentType;

import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;

import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;

/**
 * Comandos de teste:
 *   /meumod ola            mensagem no chat
 *   /meumod kit [qtd]      entrega os itens do mod
 */
public final class ModCommands {
	private ModCommands() {
	}

	static void init() {
		CommandRegistrationCallback.EVENT.register((dispatcher, buildContext, selection) ->
				dispatcher.register(Commands.literal("meumod")
						.then(Commands.literal("ola").executes(ctx -> {
							CommandSourceStack source = ctx.getSource();
							source.sendSuccess(() -> Component.translatable("commands.meumod.ola",
									source.getDisplayName()), false);
							return 1;
						}))
						.then(Commands.literal("kit")
								.executes(ctx -> darKit(ctx.getSource().getPlayerOrException(), 16))
								.then(Commands.argument("quantidade", IntegerArgumentType.integer(1, 64))
										.executes(ctx -> darKit(ctx.getSource().getPlayerOrException(),
												IntegerArgumentType.getInteger(ctx, "quantidade")))))));
	}

	private static int darKit(ServerPlayer player, int blocos) {
		player.getInventory().add(new ItemStack(ModItems.VARINHA_DO_TROVAO));
		player.getInventory().add(new ItemStack(ModBlocks.BLOCO_BRILHANTE, blocos));
		player.getInventory().add(new ItemStack(ModItems.SANDERO));
		player.sendSystemMessage(Component.translatable("commands.meumod.kit"));
		return 1;
	}
}
