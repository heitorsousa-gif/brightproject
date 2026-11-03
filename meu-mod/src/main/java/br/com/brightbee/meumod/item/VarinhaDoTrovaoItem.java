package br.com.brightbee.meumod.item;

import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.entity.EntityTypes;
import net.minecraft.world.entity.LightningBolt;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Clique direito: cai um raio no ponto para onde o jogador está olhando (até 64 blocos). */
public class VarinhaDoTrovaoItem extends Item {
	private static final double ALCANCE = 64.0;
	private static final int RECARGA_TICKS = 20; // 20 ticks = 1 segundo

	public VarinhaDoTrovaoItem(Properties properties) {
		super(properties);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		ItemStack stack = player.getItemInHand(hand);
		if (player.getCooldowns().isOnCooldown(stack)) {
			return InteractionResult.FAIL;
		}
		// A lógica do jogo roda no servidor; o cliente só confirma a animação
		if (!(level instanceof ServerLevel serverLevel)) {
			return InteractionResult.SUCCESS;
		}

		HitResult hit = player.pick(ALCANCE, 0.0f, false);
		if (hit.getType() != HitResult.Type.BLOCK) {
			return InteractionResult.PASS; // olhando para o céu ou longe demais
		}
		Vec3 alvo = hit.getLocation();

		LightningBolt raio = EntityTypes.LIGHTNING_BOLT.create(serverLevel, EntitySpawnReason.TRIGGERED);
		if (raio != null) {
			raio.snapTo(alvo);
			serverLevel.addFreshEntity(raio);
		}

		player.getCooldowns().addCooldown(stack, RECARGA_TICKS);
		return InteractionResult.SUCCESS_SERVER;
	}
}
